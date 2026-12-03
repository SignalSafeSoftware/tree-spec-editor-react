type Point = { x: number; y: number };

/** Route through a horizontal label lane, rounding step corners when requested. */
export function labelLanePath(source: Point, target: Point, y: number, radius: number): string {
    const gap = target.x - source.x;
    const left = source.x + gap * 0.15;
    const right = source.x + gap * 0.85;
    const points = [source, { x: left, y: source.y }, { x: left, y }, { x: right, y }, { x: right, y: target.y }, target]
        .filter((point, index, all) => index === 0 || point.x !== all[index - 1].x || point.y !== all[index - 1].y);
    let path = `M${source.x},${source.y}`;
    for (let index = 1; index < points.length - 1; index++) {
        const previous = points[index - 1], point = points[index], next = points[index + 1];
        const incoming = Math.hypot(point.x - previous.x, point.y - previous.y);
        const outgoing = Math.hypot(next.x - point.x, next.y - point.y);
        const r = Math.min(radius, incoming / 2, outgoing / 2);
        const before = { x: point.x + (previous.x - point.x) * r / incoming, y: point.y + (previous.y - point.y) * r / incoming };
        const after = { x: point.x + (next.x - point.x) * r / outgoing, y: point.y + (next.y - point.y) * r / outgoing };
        path += ` L${before.x},${before.y} Q${point.x},${point.y} ${after.x},${after.y}`;
    }
    return `${path} L${target.x},${target.y}`;
}
