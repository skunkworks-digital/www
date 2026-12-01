// jsdom has no layout engine; explicitly deliver viewport entry notifications
// while keeping the application's real useInView hook and observers in use.
export class TestIntersectionObserver implements IntersectionObserver {
  private static readonly instances = new Set<TestIntersectionObserver>();
  private readonly targets = new Set<Element>();
  private readonly callback: IntersectionObserverCallback;
  readonly root: Element | Document | null;
  readonly rootMargin: string;
  readonly thresholds: readonly number[];

  constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit = {}) {
    this.callback = callback;
    this.root = options.root ?? null;
    this.rootMargin = options.rootMargin ?? '0px';
    const threshold = options.threshold ?? 0;
    this.thresholds = Array.isArray(threshold) ? threshold : [threshold];
    TestIntersectionObserver.instances.add(this);
  }

  observe(target: Element) {
    this.targets.add(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
    TestIntersectionObserver.instances.delete(this);
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  static enterViewport() {
    for (const observer of [...this.instances]) {
      const entries = [...observer.targets].map(target => ({
        target,
        isIntersecting: true,
        intersectionRatio: 1,
        boundingClientRect: target.getBoundingClientRect(),
        intersectionRect: target.getBoundingClientRect(),
        rootBounds: null,
        time: performance.now(),
      }));
      if (entries.length) observer.callback(entries, observer);
    }
  }

  static reset() {
    for (const observer of [...this.instances]) observer.disconnect();
  }
}
