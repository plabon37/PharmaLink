/**
 * Full-bleed homepage hero carousel supporting CMS-configured slides, legacy
 * image lists, single fallback images, or default branded gradient slides,
 * with auto-advance, pause-on-hover, arrow controls, and dot indicators.
 */
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { HeroSlideItem } from "@/lib/discoveryApi";

interface HeroSliderProps {
  slides?: HeroSlideItem[];
  images?: string[];
  fallbackImage?: string;
  defaultBadge: string;
  defaultTitle: string;
  defaultSubtitle: string;
  intervalMs?: number;
  siteName?: string;
}

interface ResolvedSlide {
  imageUrl: string;
  badge: string;
  title: string;
  subtitle: string;
  gradient?: string;
}

// Default slides rendered when the CMS has no uploaded hero imagery
const DEFAULT_GRADIENT_SLIDES: ResolvedSlide[] = [
  {
    imageUrl: "",
    badge: "5 km Verified Local Pharmacy Network",
    title: "Trusted Local Pharmacies, Delivered Within 5 km.",
    subtitle:
      "Discover approved pharmacies near your location, browse live medicine catalogues, upload prescriptions when required, and track orders effortlessly.",
    gradient: "from-emerald-950 via-teal-900 to-slate-950",
  },
  {
    imageUrl: "",
    badge: "AI-Assisted Prescription Check",
    title: "Smart Prescription Verification in Seconds.",
    subtitle:
      "Upload your prescription once for prescription-required medicines and order seamlessly across licensed neighborhood pharmacies.",
    gradient: "from-slate-950 via-emerald-900 to-teal-950",
  },
  {
    imageUrl: "",
    badge: "Fast Doorstep Delivery",
    title: "Live Order Tracking from Store to Door.",
    subtitle:
      "Track every step from Pending to Confirmed, Dispatched, and Delivered with instant notifications and transparent delivery charges.",
    gradient: "from-teal-950 via-slate-900 to-emerald-950",
  },
];

/**
 * React UI component: hero slider. Used in: page.tsx.
 */
export function HeroSlider({
  slides,
  images,
  fallbackImage,
  defaultBadge,
  defaultTitle,
  defaultSubtitle,
  intervalMs = 4000,
  siteName = "PharmaLink",
}: HeroSliderProps) {
  // Resolve slide list priority: structured CMS slides -> legacy URL array -> single fallback image -> gradient defaults
  const resolvedSlides = useMemo<ResolvedSlide[]>(() => {
    const validSlides = (slides ?? []).filter((s) => s.imageUrl?.trim());
    if (validSlides.length > 0) {
      return validSlides.map((s) => ({
        imageUrl: s.imageUrl.trim(),
        badge: s.badge?.trim() || defaultBadge,
        title: s.title?.trim() || defaultTitle,
        subtitle: s.subtitle?.trim() || defaultSubtitle,
      }));
    }

    const legacyUrls = (images ?? []).map((u) => u.trim()).filter(Boolean);
    if (legacyUrls.length > 0) {
      return legacyUrls.map((url) => ({
        imageUrl: url,
        badge: defaultBadge,
        title: defaultTitle,
        subtitle: defaultSubtitle,
      }));
    }

    if (fallbackImage && fallbackImage.trim()) {
      return [
        {
          imageUrl: fallbackImage.trim(),
          badge: defaultBadge,
          title: defaultTitle,
          subtitle: defaultSubtitle,
        },
      ];
    }

    return DEFAULT_GRADIENT_SLIDES.map((s, i) =>
      i === 0
        ? {
            ...s,
            badge: defaultBadge || s.badge,
            title: defaultTitle || s.title,
            subtitle: defaultSubtitle || s.subtitle,
          }
        : s
    );
  }, [
    slides,
    images,
    fallbackImage,
    defaultBadge,
    defaultTitle,
    defaultSubtitle,
  ]);

  const totalSlides = resolvedSlides.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Clamp autoplay interval between 2.5s and 15s
  const safeInterval = Math.min(Math.max(intervalMs || 4000, 2500), 15000);
  const effectiveIndex = totalSlides > 0 ? activeIndex % totalSlides : 0;
  const currentSlide = resolvedSlides[effectiveIndex] ?? resolvedSlides[0];

  // Auto-advance slides when multiple slides exist and pointer is not hovering
  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, safeInterval);
    return () => window.clearInterval(timer);
  }, [totalSlides, isPaused, safeInterval]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % totalSlides);
  };

  return (
    <section
      className="group relative w-full overflow-hidden border-b border-emerald-900/20 bg-slate-950 text-white"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Full-bleed Background Slides */}
      <div className="pointer-events-none absolute inset-0">
        {resolvedSlides.map((slide, idx) => (
          <div
            key={`${slide.imageUrl || "grad"}-${idx}`}
            className={`absolute inset-0 transition-opacity duration-700 ${
              idx === effectiveIndex ? "opacity-100" : "opacity-0"
            }`}
          >
            {slide.imageUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slide.imageUrl}
                  alt={slide.title || `${siteName} slide ${idx + 1}`}
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/65 to-slate-950/35" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-slate-950/20" />
              </>
            ) : (
              <div
                className={`h-full w-full bg-gradient-to-br ${
                  slide.gradient || "from-emerald-950 via-teal-900 to-slate-950"
                }`}
              />
            )}
          </div>
        ))}
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 py-12 sm:px-6 sm:py-20 lg:px-10 lg:py-24">
        <div className="max-w-3xl space-y-5 sm:space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-950/60 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 backdrop-blur-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {currentSlide.badge}
          </span>

          <h1 className="text-2xl font-extrabold tracking-tight text-white drop-shadow-xs sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
            {currentSlide.title}
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-lg">
            {currentSlide.subtitle}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <a href="#location">
              <Button size="lg">Find Nearby Pharmacies (5 km)</Button>
            </a>
            <a href="#how-it-works">
              <Button
                variant="outline"
                size="lg"
                className="border-white/35 bg-white/10 text-white hover:bg-white/20"
              >
                How It Works
              </Button>
            </a>
          </div>

          <div className="grid max-w-lg grid-cols-3 gap-2 border-t border-white/15 pt-5 sm:gap-4">
            <div>
              <p className="text-xl font-extrabold text-white">5 km</p>
              <p className="text-xs text-slate-300">Verified Radius</p>
            </div>
            <div>
              <p className="text-xl font-extrabold text-emerald-300">100%</p>
              <p className="text-xs text-slate-300">Licensed Stores</p>
            </div>
            <div>
              <p className="text-xl font-extrabold text-white">AI</p>
              <p className="text-xs text-slate-300">Prescription Check</p>
            </div>
          </div>
        </div>
      </div>

      {/* Prev / Next arrows on hover */}
      {totalSlides > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="hidden sm:flex absolute left-3 top-1/2 z-20 h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/55 text-lg text-white opacity-0 backdrop-blur-xs transition-opacity hover:bg-slate-950/85 group-hover:opacity-100"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/55 text-lg text-white opacity-0 backdrop-blur-xs transition-opacity hover:bg-slate-950/85 group-hover:opacity-100"
          >
            ›
          </button>
        </>
      )}

      {/* Slide Indicator Dots */}
      {totalSlides > 1 && (
        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-950/50 px-3 py-1.5 backdrop-blur-xs">
          {resolvedSlides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all ${
                idx === effectiveIndex
                  ? "w-6 bg-emerald-400"
                  : "w-2 bg-white/50 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
