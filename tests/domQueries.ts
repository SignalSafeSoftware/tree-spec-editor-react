type RenderedElement = HTMLElement | SVGElement;

function descendants(container: ParentNode): RenderedElement[] {
    return Array.from(container.querySelectorAll<RenderedElement>('*'));
}

export function filterElements(container: ParentNode, predicate: (element: RenderedElement) => boolean) {
    return descendants(container).filter(predicate);
}

function only(elements: RenderedElement[]): RenderedElement {
    if (elements.length !== 1) throw new Error(`Expected one rendered element, found ${elements.length}`);
    return elements[0];
}

export function getMatchingElement(container: ParentNode, predicate: (element: RenderedElement) => boolean) {
    return only(filterElements(container, predicate));
}

export function getAllByAttributes(container: ParentNode, attributes: Record<string, string>) {
    return filterElements(container, element => Object.entries(attributes).every(([name, value]) =>
        element.getAttribute(name === 'className' ? 'class' : name) === value,
    ));
}

export function getByAttributes(container: ParentNode, attributes: Record<string, string>) {
    return only(getAllByAttributes(container, attributes));
}

export function getAllByTag(container: ParentNode, tag: string) {
    return Array.from(container.querySelectorAll<RenderedElement>(tag));
}

export function getByTag(container: ParentNode, tag: string) {
    return only(getAllByTag(container, tag));
}

export function hasDirectText(element: Element, text: string) {
    return Array.from(element.childNodes).some(child => child.nodeType === Node.TEXT_NODE && child.textContent === text);
}
