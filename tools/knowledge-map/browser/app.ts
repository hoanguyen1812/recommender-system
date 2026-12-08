import type { KnowledgeMap } from "../knowledge-map.ts";
import { COURSE_MAP_COPY, fillTemplate } from "../page/copy.ts";
import { type DiagramController, setupDiagram } from "./diagram-view.ts";
import { el, icon, render } from "../page/html.ts";
import { ALL, type CoverageFilter, DEFAULT_FILTERS, filterMap, filtersAreActive, type MapFilters } from "../core/model.ts";
import { detailsFor, type Screenshots, type Selection } from "../page/render-details.ts";
import { type GroupBy, matrixMarkup } from "../page/render-matrix.ts";
import { type ImageViewer, setupViewer } from "./viewer.ts";

const THEME_KEY = "course-map-theme";
const SEARCH_DELAY_MS = 150;
const SECTION_IDS = ["overview", "diagram", "matrix", "gaps", "documents"];

function readJson<T>(id: string, fallback: T): T {
  const element = document.getElementById(id);
  if (!element?.textContent) {
    return fallback;
  }
  return JSON.parse(element.textContent) as T;
}

const MAP = readJson<KnowledgeMap>("course-map-data", { documents: [], concepts: [], features: [], mappings: [] });
const SCREENSHOTS = readJson<Screenshots>("course-map-screenshots", {});

function byId<T extends Element>(id: string, type: { new (): T }): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`Missing #${id}`);
  }
  return element;
}

function storeTheme(theme: string): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    return;
  }
}

function currentTheme(): "light" | "dark" {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === "light" || explicit === "dark") {
    return explicit;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function setupThemeToggle(): void {
  const toggle = byId("theme-toggle", HTMLButtonElement);
  const paint = () => {
    const dark = currentTheme() === "dark";
    const label = dark ? COURSE_MAP_COPY.theme.toLight : COURSE_MAP_COPY.theme.toDark;
    toggle.innerHTML = render([icon(dark ? "sun" : "moon"), el("span", {}, label)]);
  };
  toggle.addEventListener("click", () => {
    const next = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    storeTheme(next);
    paint();
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint);
  paint();
}

function setupScrollSpy(): void {
  const links = new Map<string, HTMLAnchorElement>();
  document.querySelectorAll<HTMLAnchorElement>(".nav-link[data-section]").forEach((link) => {
    links.set(link.dataset.section ?? "", link);
  });
  const activate = (id: string) => {
    links.forEach((link, linkId) => {
      const active = linkId === id;
      link.classList.toggle("active", active);
      if (active) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  };
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (visible.length > 0) {
        activate(visible[0].target.id);
      }
    },
    { rootMargin: "-25% 0px -65% 0px" },
  );
  SECTION_IDS.forEach((id) => {
    const section = document.getElementById(id);
    if (section) {
      observer.observe(section);
    }
  });
  activate(SECTION_IDS[0]);
}

function parseSelection(value: string): Selection | null {
  const separator = value.indexOf(":");
  const kind = value.slice(0, separator);
  const id = value.slice(separator + 1);
  if (kind === "document" || kind === "concept" || kind === "feature") {
    return { kind, id };
  }
  return null;
}

function setupDetails(diagram: DiagramController, viewer: ImageViewer): void {
  const dialog = byId("details", HTMLDialogElement);
  let opener: Element | null = null;

  const open = (selection: Selection) => {
    const details = detailsFor(MAP, selection, SCREENSHOTS);
    if (!details) {
      return;
    }
    dialog.innerHTML = render(
      el(
        "div",
        { class: "drawer-inner" },
        el(
          "div",
          { class: "drawer-head" },
          el(
            "div",
            {},
            el("p", { class: "eyebrow" }, details.eyebrow),
            el("h2", { id: "details-title" }, details.title),
            details.summary ? el("p", { class: "summary" }, details.summary) : null,
          ),
          el(
            "button",
            { type: "button", class: "button icon-only", id: "details-close", "aria-label": COURSE_MAP_COPY.panel.close },
            icon("x"),
          ),
        ),
        details.body,
      ),
    );
    if (!dialog.open) {
      opener = document.activeElement;
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    byId("details-close", HTMLButtonElement).focus();
    diagram.select(`${selection.kind}:${selection.id}`);
  };

  dialog.addEventListener("click", (event) => {
    const target = event.target;
    if (target === dialog || (target instanceof Element && target.closest("#details-close"))) {
      dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    diagram.select(null);
    if (opener instanceof HTMLElement || opener instanceof SVGElement) {
      opener.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    const imageTrigger = event.target.closest<HTMLElement>("[data-view-image]");
    if (imageTrigger?.dataset.viewImage) {
      viewer.open(imageTrigger.dataset.viewImage);
      return;
    }
    const trigger = event.target.closest("[data-open]");
    const selection = trigger ? parseSelection(trigger.getAttribute("data-open") ?? "") : null;
    if (selection) {
      open(selection);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }
    const target = event.target;
    if (!(target instanceof SVGElement) || target.getAttribute("role") !== "button") {
      return;
    }
    const selection = parseSelection(target.getAttribute("data-open") ?? "");
    if (selection) {
      event.preventDefault();
      open(selection);
    }
  });
}

interface MatrixInputs {
  search: HTMLInputElement;
  document: HTMLSelectElement;
  type: HTMLSelectElement;
  importance: HTMLSelectElement;
  status: HTMLSelectElement;
  coverage: HTMLSelectElement;
  group: HTMLSelectElement;
}

function matrixInputs(): MatrixInputs {
  return {
    search: byId("filter-search", HTMLInputElement),
    document: byId("filter-document", HTMLSelectElement),
    type: byId("filter-type", HTMLSelectElement),
    importance: byId("filter-importance", HTMLSelectElement),
    status: byId("filter-status", HTMLSelectElement),
    coverage: byId("filter-coverage", HTMLSelectElement),
    group: byId("filter-group", HTMLSelectElement),
  };
}

function readFilters(inputs: MatrixInputs): MapFilters {
  return {
    query: inputs.search.value,
    document: inputs.document.value,
    type: inputs.type.value as MapFilters["type"],
    importance: inputs.importance.value as MapFilters["importance"],
    status: inputs.status.value as MapFilters["status"],
    coverage: inputs.coverage.value as CoverageFilter,
  };
}

function setupMatrix(): void {
  const inputs = matrixInputs();
  const scroll = byId("matrix-scroll", HTMLElement);
  const empty = byId("matrix-empty", HTMLElement);
  const counts = byId("matrix-counts", HTMLElement);
  const clear = byId("filter-clear", HTMLButtonElement);
  let renderedKey = JSON.stringify({ filters: DEFAULT_FILTERS, group: "document" });

  const update = () => {
    const filters = readFilters(inputs);
    const group = inputs.group.value as GroupBy;
    const view = filterMap(MAP, filters);
    counts.textContent = fillTemplate(COURSE_MAP_COPY.filters.counts, {
      concepts: view.concepts.length,
      features: view.features.length,
      links: view.mappings.length,
    });
    clear.hidden = !filtersAreActive(filters) && group === "document";
    const key = JSON.stringify({ filters, group });
    if (key === renderedKey) {
      return;
    }
    renderedKey = key;
    const nothingToShow = view.concepts.length === 0 || view.features.length === 0;
    empty.hidden = !nothingToShow;
    scroll.hidden = nothingToShow;
    if (!nothingToShow) {
      scroll.innerHTML = matrixMarkup(MAP, view, group).value;
    }
  };

  let timer = 0;
  inputs.search.addEventListener("input", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(update, SEARCH_DELAY_MS);
  });
  const selects = [inputs.document, inputs.type, inputs.importance, inputs.status, inputs.coverage, inputs.group];
  selects.forEach((select) => select.addEventListener("change", update));
  clear.addEventListener("click", () => {
    inputs.search.value = "";
    [inputs.document, inputs.type, inputs.importance, inputs.status, inputs.coverage].forEach((select) => {
      select.value = ALL;
    });
    inputs.group.value = "document";
    update();
    inputs.search.focus();
  });
  update();
}

function start(): void {
  document.documentElement.classList.add("enhanced");
  setupThemeToggle();
  setupScrollSpy();
  const diagram = setupDiagram(MAP);
  const viewer = setupViewer(MAP, SCREENSHOTS);
  setupDetails(diagram, viewer);
  setupMatrix();
}

start();
