import type { KnowledgeMap } from "../knowledge-map.ts";
import { COURSE_MAP_COPY, fillTemplate } from "../page/copy.ts";
import type { Screenshots } from "../page/render-details.ts";

const copy = COURSE_MAP_COPY.viewer;

interface ViewerElements {
  dialog: HTMLDialogElement;
  title: HTMLElement;
  position: HTMLElement;
  stage: HTMLElement;
  image: HTMLImageElement;
  previous: HTMLButtonElement;
  next: HTMLButtonElement;
  zoom: HTMLButtonElement;
  close: HTMLButtonElement;
}

function byId<T extends Element>(id: string, type: { new (): T }): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`Missing #${id}`);
  }
  return element;
}

function findElements(): ViewerElements {
  return {
    dialog: byId("viewer", HTMLDialogElement),
    title: byId("viewer-title", HTMLElement),
    position: byId("viewer-position", HTMLElement),
    stage: byId("viewer-stage", HTMLElement),
    image: byId("viewer-image", HTMLImageElement),
    previous: byId("viewer-previous", HTMLButtonElement),
    next: byId("viewer-next", HTMLButtonElement),
    zoom: byId("viewer-zoom", HTMLButtonElement),
    close: byId("viewer-close", HTMLButtonElement),
  };
}

export interface ImageViewer {
  open: (featureId: string) => void;
}

export function setupViewer(map: KnowledgeMap, screenshots: Screenshots): ImageViewer {
  const elements = findElements();
  const featureIds = map.features.map((feature) => feature.id).filter((id) => screenshots[id] !== undefined);
  let index = 0;
  let actualSize = false;
  let opener: Element | null = null;

  function setZoom(nextActualSize: boolean): void {
    actualSize = nextActualSize;
    elements.stage.classList.toggle("actual", actualSize);
    const label = elements.zoom.querySelector("span");
    if (label) {
      label.textContent = actualSize ? copy.fit : copy.actualSize;
    }
    elements.zoom.setAttribute("aria-pressed", String(actualSize));
  }

  function show(nextIndex: number): void {
    index = (nextIndex + featureIds.length) % featureIds.length;
    const featureId = featureIds[index];
    const feature = map.features.find((candidate) => candidate.id === featureId);
    const name = feature?.name ?? featureId;
    elements.image.src = screenshots[featureId];
    elements.image.alt = fillTemplate(COURSE_MAP_COPY.panel.screenshotAlt, { name });
    elements.title.textContent = name;
    elements.position.textContent = fillTemplate(copy.position, { index: index + 1, total: featureIds.length });
    elements.stage.scrollTo(0, 0);
    const single = featureIds.length < 2;
    elements.previous.hidden = single;
    elements.next.hidden = single;
  }

  elements.previous.addEventListener("click", () => show(index - 1));
  elements.next.addEventListener("click", () => show(index + 1));
  elements.zoom.addEventListener("click", () => setZoom(!actualSize));
  elements.image.addEventListener("click", () => setZoom(!actualSize));
  elements.close.addEventListener("click", () => elements.dialog.close());
  elements.dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      show(index - 1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      show(index + 1);
    }
  });
  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog || event.target === elements.stage) {
      elements.dialog.close();
    }
  });
  elements.dialog.addEventListener("close", () => {
    if (opener instanceof HTMLElement) {
      opener.focus();
    }
  });

  return {
    open(featureId) {
      const position = featureIds.indexOf(featureId);
      if (position < 0) {
        return;
      }
      opener = document.activeElement;
      setZoom(false);
      show(position);
      elements.dialog.showModal();
      elements.close.focus();
    },
  };
}
