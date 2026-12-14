import Image from "next/image";
import { Container } from "@/components/Container";
import { Reveal } from "@/components/Reveal";
import { ExportInquiryForm } from "@/components/export/ExportInquiryForm";
import { getExportCopy } from "@/lib/export-copy";
import type { Locale } from "@/lib/i18n";

const lineImages = [
  {
    src: "/assets/products/specialty-bag-front.webp",
    alt: "Maison Specialty whole bean bag with its label showing farm, altitude and flavor notes",
    contain: true,
  },
  {
    src: "/assets/roasted-bean.jpg",
    alt: "Roasted Arabica beans from Maison Coffee's roastery in Sơn La",
    contain: false,
  },
  {
    src: "/assets/drip-bag-box-english.webp",
    alt: "Box of 10 Maison Specialty drip coffee bags",
    contain: true,
  },
];

export function ExportView({ locale }: { locale: Locale }) {
  const copy = getExportCopy(locale);

  return (
    <>
      <section className="relative overflow-hidden bg-green-900">
        <Image
          src="/assets/coffee-hill.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-35"
        />
        <Container className="relative py-24 md:py-32">
          <p className="eyebrow text-gold-300">{copy.hero.eyebrow}</p>
          <h1 className="mt-4 max-w-3xl font-display text-display-lg text-cream-050">
            {copy.hero.heading}
          </h1>
          <p className="mt-6 max-w-2xl text-body-lg text-cream-050/90">{copy.hero.subhead}</p>
          <ul className="mt-6 flex flex-wrap gap-3">
            {copy.hero.markets.map((market) => (
              <li
                key={market}
                className="rounded-pill border border-cream-050/40 px-4 py-2 text-body-sm text-cream-050"
              >
                {market}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-4">
            <a
              href="#inquiry"
              className="inline-flex h-12 items-center justify-center rounded-pill bg-gold-500 px-8 text-body-md font-medium text-ink-900 transition-all duration-150 ease-brand hover:-translate-y-0.5 hover:bg-gold-600"
            >
              {copy.hero.ctaInquiry}
            </a>
            <a
              href="#lines"
              className="inline-flex h-12 items-center justify-center rounded-pill border border-cream-050/60 px-8 text-body-md font-medium text-cream-050 transition-all duration-150 ease-brand hover:-translate-y-0.5 hover:bg-cream-050/10"
            >
              {copy.hero.ctaLines}
            </a>
          </div>
        </Container>
      </section>

      <section className="border-t border-line-inverse bg-green-900 py-9 md:py-8">
        <Container>
          <dl className="grid grid-cols-2 gap-8 md:grid-cols-4">
            {copy.facts.map((fact) => (
              <div key={fact.label}>
                <dt className="font-display text-heading-lg text-gold-300">{fact.value}</dt>
                <dd className="mt-2 text-body-sm text-cream-050/80">{fact.label}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <section id="lines" className="scroll-mt-20 py-24 md:py-32">
        <Container>
          <Reveal>
            <p className="eyebrow text-green-700">{copy.lines.eyebrow}</p>
            <h2 className="mt-4 max-w-2xl font-display text-display-md text-ink-900">
              {copy.lines.heading}
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {copy.lines.items.map((item, index) => (
              <Reveal key={item.name} delayMs={index * 80}>
                <article className="flex h-full flex-col overflow-hidden rounded-md bg-white shadow-md">
                  <div className="relative aspect-[4/3] bg-cream-050">
                    <Image
                      src={lineImages[index].src}
                      alt={lineImages[index].alt}
                      fill
                      sizes="(min-width: 768px) 380px, 90vw"
                      className={lineImages[index].contain ? "object-contain p-4" : "object-cover"}
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-6">
                    <h3 className="font-display text-heading-md text-green-700">{item.name}</h3>
                    <p className="text-body-sm font-medium text-gold-700">{item.process}</p>
                    <p className="text-body-md text-ink-700">{item.body}</p>
                    <p className="mt-auto pt-4 text-body-sm text-ink-500">{item.formats}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
          <p className="mt-8 text-body-md text-ink-700">{copy.lines.note}</p>
        </Container>
      </section>

      <section className="bg-cream-050 py-24 md:py-32">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
            <Reveal>
              <p className="eyebrow text-green-700">{copy.terms.eyebrow}</p>
              <h2 className="mt-4 font-display text-display-md text-ink-900">{copy.terms.heading}</h2>
              <p className="mt-6 text-body-lg text-ink-700">{copy.terms.body}</p>
            </Reveal>
            <div className="flex flex-col gap-4">
              {copy.terms.items.map((term, index) => (
                <Reveal key={term.code} delayMs={index * 80}>
                  <div className="flex gap-5 rounded-md border border-line bg-white p-6">
                    <span className="font-display text-heading-lg text-gold-500">{term.code}</span>
                    <div>
                      <h3 className="font-display text-heading-md text-ink-900">{term.title}</h3>
                      <p className="mt-1 text-body-md text-ink-700">{term.body}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section className="py-24 md:py-32">
        <Container>
          <div className="grid items-start gap-12 lg:grid-cols-2">
            <Reveal>
              <p className="eyebrow text-green-700">{copy.docs.eyebrow}</p>
              <h2 className="mt-4 font-display text-display-md text-ink-900">{copy.docs.heading}</h2>
              <ul className="mt-8 flex flex-col divide-y divide-line">
                {copy.docs.items.map((doc) => (
                  <li key={doc.title} className="py-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-display text-heading-md text-ink-900">{doc.title}</h3>
                      {doc.status && (
                        <span className="rounded-pill bg-gold-500/20 px-3 py-0.5 text-body-sm text-gold-700">
                          {doc.status}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-body-md text-ink-700">{doc.body}</p>
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delayMs={80}>
              <div className="relative aspect-[4/5] overflow-hidden rounded-lg">
                <Image
                  src="/assets/roaster-probat.webp"
                  alt="PROBAT drum roaster and cooling tray at Maison Coffee's roastery in Mai Sơn, Sơn La"
                  fill
                  sizes="(min-width: 1024px) 560px, 90vw"
                  className="object-cover"
                />
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      <section className="bg-green-900 py-24 md:py-32">
        <Container>
          <Reveal>
            <p className="eyebrow text-gold-300">{copy.steps.eyebrow}</p>
            <h2 className="mt-4 max-w-2xl font-display text-display-md text-cream-050">
              {copy.steps.heading}
            </h2>
          </Reveal>
          <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            {copy.steps.items.map((step, index) => (
              <Reveal key={step.title} delayMs={index * 80}>
                <div>
                  <p className="font-display text-display-md text-gold-500">
                    {String(index + 1).padStart(2, "0")}
                  </p>
                  <h3 className="mt-3 font-display text-heading-md text-cream-050">{step.title}</h3>
                  <p className="mt-2 text-body-md text-cream-050/80">{step.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-24 md:py-32">
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <Reveal>
              <div className="relative aspect-[4/5] overflow-hidden rounded-lg">
                <Image
                  src="/assets/coffee-expo/maison-ciie-shanghai.jpg"
                  alt={copy.shows.imageAlt}
                  fill
                  sizes="(min-width: 1024px) 560px, 90vw"
                  className="object-cover"
                />
              </div>
            </Reveal>
            <Reveal delayMs={80}>
              <p className="eyebrow text-green-700">{copy.shows.eyebrow}</p>
              <h2 className="mt-4 font-display text-display-md text-ink-900">{copy.shows.heading}</h2>
              <ul className="mt-8 flex flex-col gap-3">
                {copy.shows.items.map((show) => (
                  <li key={show} className="flex items-center gap-3 text-body-lg text-ink-700">
                    <span aria-hidden className="h-2 w-2 rounded-full bg-gold-500" />
                    {show}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </Container>
      </section>

      <section id="inquiry" className="scroll-mt-20 bg-cream-050 py-24 md:py-32">
        <Container>
          <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
            <Reveal>
              <p className="eyebrow text-green-700">{copy.form.eyebrow}</p>
              <h2 className="mt-4 font-display text-display-md text-ink-900">{copy.form.heading}</h2>
              <p className="mt-6 text-body-lg text-ink-700">{copy.form.body}</p>
            </Reveal>
            <Reveal delayMs={80}>
              <div className="rounded-lg bg-green-900 p-8 md:p-10">
                <ExportInquiryForm copy={copy.form} locale={locale} />
              </div>
            </Reveal>
          </div>
        </Container>
      </section>
    </>
  );
}
