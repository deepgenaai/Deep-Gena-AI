import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Gift,
  HelpCircle,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { BubblyButton } from '../components/BubblyButton';
import { ProfitTrackerWidget } from '../components/ProfitTrackerWidget';
import { WhatsAppButton } from '../components/WhatsAppButton';
import {
  AppRoute,
  DONATION_TIERS,
  DonationTierName,
  OFFICIAL_PAYMENT_ADDRESS,
  PlatformConfig,
  PROGRAM_TARGET_YEAR,
  SUPPORT_EMAIL,
} from '../types';

interface AboutPageProps {
  config: PlatformConfig;
  onNavigate: (route: AppRoute) => void;
  onOpenDonate: (tier?: DonationTierName) => void;
}

const FAQ_ITEMS = [
  {
    q: 'What is DeepGenaAi?',
    a: 'DeepGenaAi is an AI project built to help with gold trading. Our internal operations remain private, and public pages share how voluntary donations support our project.',
  },
  {
    q: 'Is this an investment?',
    a: 'No. This is strictly voluntary donation support only, not an investment. There are no shares, securities, guaranteed returns, or promised profits.',
  },
  {
    q: 'When do I get gifts?',
    a: 'We share daily gifts at 19:00 (7:00 PM). You must be online to collect your gift in your dashboard before it expires 30 minutes later at 19:30.',
  },
  {
    q: 'How does Green Day work?',
    a: 'When Admin activates a Green Day, approved donors receive a 10% gift credit waiting for collection at 19:00. On a Red Day, no 10% distribution occurs.',
  },
  {
    q: 'How do I withdraw?',
    a: 'Open your private dashboard, choose your USDT network (TRC20 or ERC20), enter your wallet address, and request at least $10 USDT. Requests are reviewed and processed within 3 to 5 days.',
  },
  {
    q: 'What currency do you accept?',
    a: 'We accept USDT only on TRC20 or ERC20. Always double check the wallet address before sending any donation.',
  },
  {
    q: 'When does the program close?',
    a: 'Our donation program runs until our $200,000 target is reached or until the year 2030, whichever comes first.',
  },
];

export function AboutPage({ config, onNavigate, onOpenDonate }: AboutPageProps) {
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  async function handleCopyAddress() {
    try {
      await navigator.clipboard.writeText(OFFICIAL_PAYMENT_ADDRESS);
      setCopiedAddr(true);
      window.setTimeout(() => setCopiedAddr(false), 2000);
    } catch {
      setCopiedAddr(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 pb-8">
      {/* Core Message */}
      <section className="glass-bubble rounded-[36px] p-6 sm:p-10">
        <p className="text-xs font-semibold text-violet-700 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" />
          <span>About and Donations</span>
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent [text-wrap:balance]">
          DeepGenaAi Needs Your Help and Support
        </h1>
        <p className="mt-4 max-w-3xl text-sm sm:text-base leading-relaxed text-slate-600">
          DeepGenaAi is a powerful AI built to change gold trading, but its full potential
          requires stable capital. Realistically speaking, trading cannot be profitable
          without stable capital. Every donation helps our AI grow and takes us to a
          better stage. We appreciate every donation. Our AI needs your help and support
          only.
        </p>

        <div className="mt-5 rounded-[24px] bg-gradient-to-r from-violet-50/90 to-blue-50/90 border border-white p-5">
          <h2 className="text-sm font-bold text-slate-900">Goal and Journey</h2>
          <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
            Our goal is to reach $200,000 by {PROGRAM_TARGET_YEAR}. We are making sure
            everyone joins us on that journey with our daily gifts and green days. Once
            the target is reached, the program closes down.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <BubblyButton variant="primary" size="md" onClick={() => onOpenDonate()}>
            <span>Make a Donation</span>
          </BubblyButton>
          <BubblyButton variant="white" size="md" onClick={() => onNavigate('join')}>
            <span>Join Our Team</span>
          </BubblyButton>
          <WhatsAppButton size="md" />
        </div>
      </section>

      {/* Profit Tracking System */}
      <ProfitTrackerWidget config={config} />

      {/* Donation Account Tiers */}
      <section>
        <div className="mb-3 px-1">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Donation Account Tiers
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Send your voluntary USDT donation, upload a screenshot, and wait for Admin approval to activate your account tier.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {DONATION_TIERS.map((tier) => (
            <div
              key={tier.name}
              className={`glass-bubble flex flex-col justify-between rounded-[32px] p-6 transition-transform duration-300 hover:scale-[1.015] ${
                tier.name === 'Standard' ? 'ring-2 ring-violet-300' : ''
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-900">{tier.label}</h3>
                  <span className="text-xs font-semibold text-violet-700">
                    {tier.name === 'Standard' ? 'Popular' : tier.name}
                  </span>
                </div>
                <p className="mt-3 text-4xl font-bold font-mono tabular-nums bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
                  ${tier.amount}
                </p>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  {tier.description}
                </p>
                <ul className="mt-5 space-y-2 border-t border-violet-100 pt-4 text-xs text-slate-700">
                  {tier.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6">
                <BubblyButton
                  variant={tier.name === 'Standard' ? 'primary' : 'blue'}
                  size="md"
                  fullWidth
                  onClick={() => onOpenDonate(tier.name)}
                >
                  <span>Select {tier.name} (${tier.amount})</span>
                </BubblyButton>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Daily Gifts and Payment Contact Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="glass-bubble rounded-[32px] p-6 sm:p-7 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 to-blue-500 text-white shadow-md">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Daily Gifts</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                We send gifts every day at 19:00 (7:00 PM). You must be online to collect
                yours, otherwise it will expire within 30 minutes (by 19:30).
              </p>
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-violet-600" />
                Internal operations remain private for project security.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-violet-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">Official Gmail</p>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="text-sm sm:text-base font-semibold font-mono text-blue-700 hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>
            </div>
            <a href={`mailto:${SUPPORT_EMAIL}`}>
              <BubblyButton variant="white" size="sm">
                <Mail className="h-3.5 w-3.5 text-violet-700" />
                <span>Email Us</span>
              </BubblyButton>
            </a>
          </div>
        </section>

        <section className="glass-bubble rounded-[32px] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Payment Address and QR Code
            </h2>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
              USDT only
            </span>
          </div>

          <div className="mt-4 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
            <div className="shrink-0 rounded-2xl bg-white p-3 border border-violet-100 shadow-sm">
              <QRCodeSVG
                value={OFFICIAL_PAYMENT_ADDRESS}
                size={112}
                bgColor="#FFFFFF"
                fgColor="#312E81"
                level="M"
              />
            </div>
            <div className="flex-1 min-w-0 w-full">
              <p className="text-xs font-medium text-slate-500">
                Official USDT Address
              </p>
              <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center gap-2">
                <code className="flex-1 break-all rounded-2xl bg-violet-50/70 border border-violet-100 px-3 py-2 text-xs text-slate-900">
                  {OFFICIAL_PAYMENT_ADDRESS}
                </code>
                <BubblyButton
                  variant="purple"
                  size="sm"
                  onClick={() => void handleCopyAddress()}
                >
                  {copiedAddr ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedAddr ? 'Copied' : 'Copy'}</span>
                </BubblyButton>
              </div>
              <div className="mt-3 rounded-2xl bg-amber-50/90 border border-amber-200 px-3 py-2.5 flex items-start gap-2 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Send USDT only on TRC20 or ERC20. Please double check the wallet address before sending.
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bubbly FAQ Accordion */}
      <section className="glass-bubble rounded-[36px] p-6 sm:p-9">
        <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
          <HelpCircle className="h-4 w-4" />
          <span>Questions and Answers</span>
        </div>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
          Frequently Asked Questions
        </h2>

        <div className="mt-5 space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-[24px] bg-white/85 border border-white shadow-sm overflow-hidden transition-all"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-violet-50/50 transition-colors"
                >
                  <span className="text-sm font-bold text-slate-900">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-violet-700 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen ? (
                  <div className="px-5 pb-4 pt-1 text-sm text-slate-600 leading-relaxed border-t border-violet-50">
                    {item.a}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
