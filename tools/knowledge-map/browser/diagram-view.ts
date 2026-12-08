import type { KnowledgeMap } from "../knowledge-map.ts";
import { COURSE_MAP_COPY, fillTemplate } from "../page/copy.ts";
import { el } from "../page/html.ts";
import { connectedNodeIds, type GraphLayout, isEdgeHighlighted } from "../core/graph-layout.ts";
import { toMermaid } from "../core/mermaid.ts";
import { ALL, type DiagramMode, diagramFilters, filterMap, type MapView } from "../core/model.ts";
import { type DiagramBox, diagramMarkup } from "../page/render-diagram.ts";
import { DIAGRAM_CSS } from "../page/styles.ts";

const copy = COURSE_MAP_COPY.diagram;
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const MIN_SCALE = 0.1;
const MAX_SCALE = 3;
const ZOOM_STEP = 1.25;
const READABLE_START_SCALE = 0.75;
const DRAG_THRESHOLD = 4;
const MAX_CANVAS_SIDE = 16_000;

interface DiagramElements {
  frame: HTMLElement;
  mode: HTMLSelectElement;
  document: HTMLSelectElement;
  counts: HTMLElement;
  status: HTMLElement;
}

function requireElement<T extends Element>(id: string, type: { new (): T }): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`Missing #${id}`);
  }
  return element;
}

function findElements(): DiagramElements {
  return {
    frame: requireElement("diagram-frame", HTMLElement),
    mode: requireElement("diagram-mode", HTMLSelectElement),
    document: requireElement("diagram-document", HTMLSelectElement),
    counts: requireElement("diagram-counts", HTMLElement),
    status: requireElement("diagram-status", HTMLElement),
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function resolvedCss(css: string): string {
  const styles = getComputedStyle(document.documentElement);
  return css.replace(/var\((--[a-z-]+)\)/g, (match, name: string) => styles.getPropertyValue(name).trim() || match);
}

function standaloneSvg(markup: string, box: DiagramBox): string {
  const background = getComputedStyle(document.body).backgroundColor;
  const openingEnd = markup.indexOf(">") + 1;
  const opening = markup.slice(0, openingEnd).replace("<svg ", `<svg xmlns="${SVG_NAMESPACE}" `);
  const extras = `<style>${resolvedCss(DIAGRAM_CSS)}</style><rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" fill="${background}"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n${opening}${extras}${markup.slice(openingEnd)}`;
}

async function svgToPng(svgText: string, box: DiagramBox): Promise<Blob> {
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("image"));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  });
  const pixelRatio = Math.max(box.width, box.height) * 2 <= MAX_CANVAS_SIDE ? 2 : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(box.width * pixelRatio);
  canvas.height = Math.ceil(box.height * pixelRatio);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("canvas");
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("blob"))), "image/png");
  });
}

export interface DiagramController {
  select: (nodeId: string | null) => void;
}

export function setupDiagram(map: KnowledgeMap): DiagramController {
  const elements = findElements();
  const { frame } = elements;
  let view: MapView = filterMap(map, diagramFilters(elements.mode.value as DiagramMode, elements.document.value));
  let rendered = diagramMarkup(map, view);
  let layout: GraphLayout = rendered.layout;
  let scale = 1;
  let hoveredId: string | null = null;
  let selectedId: string | null = null;
  let nodeElements = new Map<string, SVGGElement>();
  let edgeElements = new Map<string, Element[]>();

  function currentSvg(): SVGSVGElement | null {
    return frame.querySelector("svg.diagram-svg");
  }

  function indexElements(): void {
    nodeElements = new Map();
    edgeElements = new Map();
    frame.querySelectorAll<SVGGElement>(".node[data-id]").forEach((element) => {
      nodeElements.set(element.dataset.id ?? "", element);
    });
    frame.querySelectorAll<SVGElement>("[data-edge]").forEach((element) => {
      const id = element.dataset.edge ?? "";
      edgeElements.set(id, [...(edgeElements.get(id) ?? []), element]);
    });
  }

  function applyScale(): void {
    const svg = currentSvg();
    if (!svg) {
      return;
    }
    svg.style.width = `${rendered.box.width * scale}px`;
    svg.style.height = `${rendered.box.height * scale}px`;
  }

  function zoomAround(nextScale: number, pointX: number, pointY: number): void {
    const contentX = (frame.scrollLeft + pointX) / scale;
    const contentY = (frame.scrollTop + pointY) / scale;
    scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    applyScale();
    frame.scrollLeft = contentX * scale - pointX;
    frame.scrollTop = contentY * scale - pointY;
  }

  function zoomCentre(factor: number): void {
    zoomAround(scale * factor, frame.clientWidth / 2, frame.clientHeight / 2);
  }

  function fitWidth(): void {
    scale = clamp(frame.clientWidth / rendered.box.width, MIN_SCALE, 1.4);
    applyScale();
    frame.scrollLeft = 0;
    frame.scrollTop = 0;
  }

  function readableStart(): void {
    fitWidth();
    if (scale < READABLE_START_SCALE) {
      scale = READABLE_START_SCALE;
      applyScale();
    }
  }

  function fitAll(): void {
    scale = clamp(Math.min(frame.clientWidth / rendered.box.width, frame.clientHeight / rendered.box.height), MIN_SCALE, 1.4);
    applyScale();
    frame.scrollLeft = 0;
    frame.scrollTop = 0;
  }

  function highlight(): void {
    const svg = currentSvg();
    const activeId = hoveredId ?? selectedId;
    if (!svg) {
      return;
    }
    if (!activeId || !nodeElements.has(activeId)) {
      svg.classList.remove("has-active");
      svg.querySelectorAll(".on").forEach((element) => element.classList.remove("on"));
      return;
    }
    const connected = connectedNodeIds(layout, activeId);
    svg.classList.add("has-active");
    nodeElements.forEach((element, id) => element.classList.toggle("on", connected.has(id)));
    for (const edge of layout.edges) {
      const on = isEdgeHighlighted(edge, connected);
      edgeElements.get(edge.id)?.forEach((element) => element.classList.toggle("on", on));
    }
  }

  function updateCounts(): void {
    elements.counts.textContent = fillTemplate(copy.counts, {
      documents: view.documents.length,
      concepts: view.concepts.length,
      features: view.features.length,
    });
  }

  function rerender(): void {
    view = filterMap(map, diagramFilters(elements.mode.value as DiagramMode, elements.document.value));
    rendered = diagramMarkup(map, view);
    layout = rendered.layout;
    hoveredId = null;
    selectedId = null;
    const emptyNote = el("p", { class: "empty-note" }, copy.empty);
    frame.innerHTML = view.concepts.length === 0 ? emptyNote.value : rendered.markup.value;
    indexElements();
    updateCounts();
    readableStart();
  }

  function nodeIdFrom(target: EventTarget | null): string | null {
    if (!(target instanceof Element)) {
      return null;
    }
    return target.closest<SVGGElement>(".node[data-id]")?.dataset.id ?? null;
  }

  frame.addEventListener("pointerover", (event) => {
    const id = nodeIdFrom(event.target);
    if (id !== hoveredId) {
      hoveredId = id;
      highlight();
    }
  });
  frame.addEventListener("pointerleave", () => {
    hoveredId = null;
    highlight();
  });
  frame.addEventListener("focusin", (event) => {
    hoveredId = nodeIdFrom(event.target);
    highlight();
  });
  frame.addEventListener("focusout", () => {
    hoveredId = null;
    highlight();
  });

  let drag: { x: number; y: number; left: number; top: number; moved: boolean } | null = null;
  let suppressClick = false;

  frame.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) {
      return;
    }
    drag = { x: event.clientX, y: event.clientY, left: frame.scrollLeft, top: frame.scrollTop, moved: false };
  });
  frame.addEventListener("pointermove", (event) => {
    if (!drag) {
      return;
    }
    const deltaX = event.clientX - drag.x;
    const deltaY = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD) {
      return;
    }
    if (!drag.moved) {
      drag.moved = true;
      frame.setPointerCapture(event.pointerId);
      frame.classList.add("panning");
    }
    frame.scrollLeft = drag.left - deltaX;
    frame.scrollTop = drag.top - deltaY;
  });
  const endDrag = () => {
    suppressClick = drag?.moved ?? false;
    drag = null;
    frame.classList.remove("panning");
  };
  frame.addEventListener("pointerup", endDrag);
  frame.addEventListener("pointercancel", endDrag);
  frame.addEventListener(
    "click",
    (event) => {
      if (suppressClick) {
        suppressClick = false;
        event.stopPropagation();
        event.preventDefault();
        return;
      }
      const id = nodeIdFrom(event.target);
      selectedId = id;
      highlight();
    },
    true,
  );
  frame.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      event.preventDefault();
      const rect = frame.getBoundingClientRect();
      zoomAround(scale * Math.exp(-event.deltaY * 0.0015), event.clientX - rect.left, event.clientY - rect.top);
    },
    { passive: false },
  );
  frame.addEventListener("keydown", (event) => {
    if (event.target !== frame) {
      return;
    }
    if (event.key === "+" || event.key === "=") {
      zoomCentre(ZOOM_STEP);
    }
    if (event.key === "-") {
      zoomCentre(1 / ZOOM_STEP);
    }
  });

  elements.mode.addEventListener("change", rerender);
  elements.document.addEventListener("change", rerender);
  requireElement("diagram-zoom-in", HTMLButtonElement).addEventListener("click", () => zoomCentre(ZOOM_STEP));
  requireElement("diagram-zoom-out", HTMLButtonElement).addEventListener("click", () => zoomCentre(1 / ZOOM_STEP));
  requireElement("diagram-fit-width", HTMLButtonElement).addEventListener("click", fitWidth);
  requireElement("diagram-fit", HTMLButtonElement).addEventListener("click", fitAll);

  function fileStem(): string {
    const suffix = elements.document.value === ALL ? "" : `-${elements.document.value}`;
    return `${copy.fileStem}-${elements.mode.value}${suffix}`;
  }

  requireElement("diagram-download-svg", HTMLButtonElement).addEventListener("click", () => {
    const svgText = standaloneSvg(rendered.markup.value, rendered.box);
    downloadBlob(new Blob([svgText], { type: "image/svg+xml;charset=utf-8" }), `${fileStem()}.svg`);
  });
  const pngButton = requireElement("diagram-download-png", HTMLButtonElement);
  pngButton.addEventListener("click", async () => {
    pngButton.disabled = true;
    elements.status.textContent = "";
    try {
      const blob = await svgToPng(standaloneSvg(rendered.markup.value, rendered.box), rendered.box);
      downloadBlob(blob, `${fileStem()}.png`);
    } catch {
      elements.status.textContent = copy.exportFailed;
    } finally {
      pngButton.disabled = false;
    }
  });
  requireElement("diagram-download-mermaid", HTMLButtonElement).addEventListener("click", () => {
    downloadBlob(new Blob([toMermaid(view)], { type: "text/plain;charset=utf-8" }), `${fileStem()}.mmd`);
  });

  indexElements();
  readableStart();

  return {
    select(nodeId) {
      selectedId = nodeId;
      highlight();
    },
  };
}
