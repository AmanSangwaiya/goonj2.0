import React, { useState } from "react";

const ERROR_IMG_SRC = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODgiIGhlaWdodD0iODgiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZyIgc3Ryb2tlPSIjMDAwIiBzdHJva2UtbGluZWpvaW49InJvdW5kIiBvcGFjaXR5PSIuMyIgZmlsbD0ibm9uZSIgc3Ryb2tlLXdpZHRoPSIzLjciPjxyZWN0IHg9IjE2IiB5PSIxNiIgd2lkdGg9IjU2IiBoZWlnaHQ9IjU2IiByeD0iNiIvPjxwYXRoIGQ9Im0xNiA1OCAxNi0xOCAzMiAzMiIvPjxjaXJjbGUgY3g9IjUzIiBjeT0iMzUiIHI9IjciLz48L3N2Zz4KCg==";

export function ImageWithFallback(props) {
  const [didError, setDidError] = useState(false);
  const { src, alt, style, className, loading = "lazy", decoding = "async", ...rest } = props;

  // Lazy loading is the safe default for the image-heavy gallery/team pages.
  // Hero images can still opt out by passing loading="eager" when needed.
  if (didError) {
    return <div className={`inline-block bg-gray-100 text-center align-middle ${className ?? ""}`} style={style}>
      <div className="flex items-center justify-center w-full h-full">
        <img src={ERROR_IMG_SRC} alt="Error loading image" loading="lazy" decoding="async" data-original-url={src} />
      </div>
    </div>;
  }

  return <img src={src} alt={alt} className={className} style={style} loading={loading} decoding={decoding} {...rest} onError={() => setDidError(true)} />;
}
