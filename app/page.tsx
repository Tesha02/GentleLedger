export default function Home() {
  const features = [
    {
      title: "Deals Pipeline",
      description:
        "Track opportunities from first conversation to close in one visual pipeline.",
    },
    {
      title: "Tasks & Follow-Ups",
      description:
        "Keep every rep accountable with due dates, priorities, and next actions.",
    },
    {
      title: "Dashboard KPIs",
      description:
        "Monitor revenue health, activity trends, and team performance at a glance.",
    },
    {
      title: "Multi-Tenant Workspaces",
      description:
        "Separate organizations and data cleanly while managing multiple teams.",
    },
    {
      title: "Role-Based Access",
      description:
        "Give admins control and sales reps focus with clear permissions by role.",
    },
  ];

  const pricingTiers = [
    {
      name: "Starter",
      price: "$19",
      description: "For small teams building a repeatable sales process.",
      cta: "Start Free",
      highlights: [
        "Up to 5 users",
        "Core CRM pipeline",
        "Task management",
        "Email support",
      ],
      featured: false,
    },
    {
      name: "Growth",
      price: "$49",
      description: "For scaling teams that need visibility and control.",
      cta: "Choose Growth",
      highlights: [
        "Up to 25 users",
        "Advanced dashboards",
        "Role-based permissions",
        "Priority support",
      ],
      featured: true,
    },
    {
      name: "Enterprise",
      price: "Custom",
      description: "For larger organizations with complex requirements.",
      cta: "Contact Sales",
      highlights: [
        "Unlimited users",
        "Custom onboarding",
        "Security reviews",
        "Dedicated success manager",
      ],
      featured: false,
    },
  ];

  const faqs = [
    {
      question: "Is this CRM suitable for multi-organization teams?",
      answer:
        "Yes. The platform is designed for multi-tenant workspaces so each organization stays isolated.",
    },
    {
      question: "Can I manage deals and tasks in one place?",
      answer:
        "Yes. Deals, follow-ups, owners, and priorities are connected so reps always know the next action.",
    },
    {
      question: "Do you support role-based permissions?",
      answer:
        "Yes. Admin and Sales roles help you control access while keeping workflows simple.",
    },
    {
      question: "Is there a free trial?",
      answer:
        "Yes. You can start with the Starter plan trial and upgrade when your pipeline grows.",
    },
    {
      question: "Do I need a credit card to get started?",
      answer:
        "No. You can explore the platform before adding billing details.",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <nav
          className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4"
          aria-label="Primary"
        >
          <a href="#" className="text-lg font-semibold tracking-tight">
            SaaS CRM
          </a>
          <ul className="flex items-center gap-6 text-sm font-medium text-slate-700">
            <li>
              <a className="hover:text-slate-950" href="#features">
                Features
              </a>
            </li>
            <li>
              <a className="hover:text-slate-950" href="#pricing">
                Pricing
              </a>
            </li>
            <li>
              <a className="hover:text-slate-950" href="#faq">
                FAQ
              </a>
            </li>
          </ul>
        </nav>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0"
            aria-hidden="true"
            style={{
              background:
                "radial-gradient(circle at 20% 20%, rgba(15, 118, 110, 0.2), transparent 42%), radial-gradient(circle at 80% 10%, rgba(30, 64, 175, 0.18), transparent 34%)",
            }}
          />
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start px-6 py-20 sm:py-24 lg:py-28">
            <p className="mb-5 rounded-full border border-teal-200 bg-teal-50 px-4 py-1.5 text-sm font-medium text-teal-700">
              Built for modern B2B sales teams
            </p>
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Close more deals with a CRM your team actually uses.
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-700 sm:text-lg sm:leading-8">
              SaaS CRM keeps your pipeline, tasks, and team performance aligned
              in one focused workspace so you can move opportunities forward
              faster.
            </p>
            <div className="mt-10 flex w-full flex-col gap-4 sm:w-auto sm:flex-row">
              <a
                href="/auth/login"
                className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-700"
              >
                Get Started
              </a>
              <a
                href="#features"
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100"
              >
                Explore Features
              </a>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Everything your CRM needs, without the bloat
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-700">
              Built for teams that want clean workflows, better visibility, and
              reliable collaboration.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.title}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h3 className="text-lg font-semibold text-slate-950">
                  {feature.title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-slate-700">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section id="pricing" className="border-y border-slate-200 bg-white">
          <div className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Pricing that scales with your team
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-700">
                Simple tiers for growing sales organizations. No hidden fees.
              </p>
            </div>
            <div className="mt-10 grid gap-5 lg:grid-cols-3">
              {pricingTiers.map((tier) => (
                <article
                  key={tier.name}
                  className={`rounded-xl border p-6 ${
                    tier.featured
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-900"
                  }`}
                >
                  <h3 className="text-xl font-semibold">{tier.name}</h3>
                  <p
                    className={`mt-2 text-3xl font-semibold ${
                      tier.featured ? "text-white" : "text-slate-950"
                    }`}
                  >
                    {tier.price}
                    {tier.price !== "Custom" ? (
                      <span
                        className={`ml-1 text-base font-medium ${
                          tier.featured ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        /month
                      </span>
                    ) : null}
                  </p>
                  <p
                    className={`mt-4 text-sm leading-6 ${
                      tier.featured ? "text-slate-200" : "text-slate-700"
                    }`}
                  >
                    {tier.description}
                  </p>
                  <ul className="mt-5 space-y-2 text-sm">
                    {tier.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span aria-hidden="true">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <a
                    href="/auth/login"
                    className={`mt-6 inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                      tier.featured
                        ? "bg-white text-slate-950 hover:bg-slate-200"
                        : "bg-slate-900 text-white hover:bg-slate-700"
                    }`}
                  >
                    {tier.cta}
                  </a>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-20">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Frequently asked questions
            </h2>
          </div>
          <div className="mt-8 space-y-3">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-xl border border-slate-200 bg-white px-5 py-4"
              >
                <summary className="cursor-pointer list-none text-base font-semibold text-slate-900">
                  {faq.question}
                </summary>
                <p className="mt-3 text-sm leading-6 text-slate-700">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} SaaS CRM. All rights reserved.</p>
          <ul className="flex flex-wrap items-center gap-5">
            <li>
              <a className="hover:text-slate-950" href="#features">
                Features
              </a>
            </li>
            <li>
              <a className="hover:text-slate-950" href="#pricing">
                Pricing
              </a>
            </li>
            <li>
              <a className="hover:text-slate-950" href="#faq">
                FAQ
              </a>
            </li>
            <li>
              <a className="hover:text-slate-950" href="/auth/login">
                Get Started
              </a>
            </li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
