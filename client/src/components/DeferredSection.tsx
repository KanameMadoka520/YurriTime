import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type DeferredSectionProps = {
  children: ReactNode;
  fallback: ReactNode;
  className?: string;
  rootMargin?: string;
};

export default function DeferredSection({
  children,
  fallback,
  className,
  rootMargin = "240px 0px",
}: DeferredSectionProps) {
  const [visible, setVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (visible) return;
    const node = containerRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        startTransition(() => setVisible(true));
        observer.disconnect();
      },
      { rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [rootMargin, visible]);

  return (
    <div ref={containerRef} className={className}>
      {visible ? children : fallback}
    </div>
  );
}
