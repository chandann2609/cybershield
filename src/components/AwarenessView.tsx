import { CheckCircle2, ExternalLink, PhoneCall } from "lucide-react";

const AWARENESS_TOPICS = [
  {
    title: "Phishing attacks",
    description:
      "Fraudulent messages and websites try to steal passwords, OTPs, and financial information.",
    tips: [
      "Check the sender's address carefully.",
      "Avoid clicking unexpected links.",
      "Never share OTPs or passwords.",
    ],
  },
  {
    title: "Digital arrest scams",
    description:
      "Scammers impersonate police or government officials and use threats to demand money.",
    tips: [
      "No genuine digital arrest exists.",
      "Do not pay to avoid a fake arrest.",
      "Contact the police through official channels.",
    ],
  },
  {
    title: "Malicious applications",
    description:
      "Fake or modified apps can steal data, abuse permissions, or compromise your device.",
    tips: [
      "Install apps only from trusted stores.",
      "Review requested permissions carefully.",
      "Avoid unknown APK download links.",
    ],
  },
  {
    title: "Online financial safety",
    description:
      "Fraudsters use urgency, impersonation, and fake payment requests to steal money.",
    tips: [
      "Verify payment requests independently.",
      "Never share banking credentials.",
      "Enable real-time transaction alerts.",
    ],
  },
];

export function AwarenessView() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50">
          Cybersecurity Awareness
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Understand common online threats and practical ways to protect your accounts and finances.
        </p>
      </div>

      <section
        aria-label="Common cyber threats"
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        {AWARENESS_TOPICS.map((topic) => (
          <article
            key={topic.title}
            className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-6 backdrop-blur-md"
          >
            <h2 className="text-lg font-semibold text-indigo-300">
              {topic.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {topic.description}
            </p>
            <ul className="mt-4 space-y-2 border-t border-indigo-400/15 pt-4">
              {topic.tips.map((tip) => (
                <li
                  key={tip}
                  className="flex items-start gap-2.5 text-sm text-slate-200"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section
        aria-label="India cybercrime reporting"
        className="rounded-2xl border border-indigo-400/20 bg-[#11172d]/80 p-6 backdrop-blur-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-lg font-semibold text-slate-100">
              India Cybercrime Reporting
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              If you experience financial cyber fraud, contact the national cybercrime helpline immediately or submit a report on the official portal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-xs font-medium text-slate-400">
                National Helpline
              </p>
              <p className="mt-1 flex items-center gap-2 font-mono text-3xl font-semibold tabular-nums text-emerald-400">
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
                <span>1930</span>
              </p>
            </div>

            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-indigo-400/30 bg-[#172042] px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-[#1f2b57] whitespace-nowrap shrink-0"
            >
              <span>cybercrime.gov.in</span>
              <ExternalLink className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
