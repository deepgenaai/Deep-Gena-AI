import { ShieldCheck } from 'lucide-react';
import { BubblyButton } from '../components/BubblyButton';
import { AppRoute, SUPPORT_EMAIL } from '../types';

interface TermsPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function TermsPage({ onNavigate }: TermsPageProps) {
  const sections = [
    {
      title: '1. Not an Investment',
      body: 'This is NOT an investment. Every payment sent through this website is a voluntary donation to support the DeepGenaAi project. By signing in or submitting a donation, you agree that you are not purchasing shares, equity, securities, or any financial product.',
    },
    {
      title: '2. Project Expiration in 2030',
      body: 'The DeepGenaAi donation project and program will expire in 2030. Our target year is 2030. If the $200,000 donation target is reached before 2030, the program may close down earlier.',
    },
    {
      title: '3. Non Refundable and Non Transferable',
      body: 'All voluntary donations are final, non refundable, and non transferable between accounts or individuals. Please double check every wallet address and network before sending.',
    },
    {
      title: '4. Not Financial Advice and Age 18 Plus',
      body: 'Nothing on this website is financial, investment, tax, or legal advice. You must be at least 18 years old to sign in, use this platform, or submit a voluntary donation.',
    },
    {
      title: '5. Voluntary Support Only',
      body: 'All donations are voluntary support intended to help our AI project grow and operate. No financial return, payout, interest, or profit is promised or guaranteed to any donor or user.',
    },
    {
      title: '6. Currency and Withdrawal Rules',
      body: 'We accept USDT only on TRC20 or ERC20 networks. Gift balance withdrawals require a minimum threshold of $10 USDT and are reviewed and processed within 3 to 5 days.',
    },
    {
      title: '7. Daily Gifts and Expiry Window',
      body: 'Daily gifts become available at 19:00 (7:00 PM). Users must be online to collect their gift inside the dashboard, otherwise unclaimed gifts expire within 30 minutes at 19:30.',
    },
    {
      title: '8. Protection Against Spam, Misuse, and Abuse',
      body: 'Users may not spam referral links, upload false payment screenshots, create duplicate accounts for abuse, or attempt to treat this platform as an investment contract. Accounts that misuse the platform may be suspended or removed.',
    },
    {
      title: '9. Liability and Legal Protection',
      body: 'DeepGenaAi, its team, and its creators are not liable for any loss, expectation, or claim resulting from voluntary donations. By using this site, you agree not to bring legal claims treating voluntary donations as investments or guaranteed financial obligations.',
    },
    {
      title: '10. Privacy and Internal Operations',
      body: 'The inner workings of DeepGenaAi remain private. Public pages exist solely to share donation information, terms, privacy details, and team support requests. If you have questions about these terms, email us at ' + SUPPORT_EMAIL + '.',
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-6 pb-8 max-w-4xl mx-auto w-full">
      <section className="glass-bubble rounded-[36px] p-6 sm:p-10">
        <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
          <ShieldCheck className="h-4 w-4" />
          <span>Agreement</span>
        </div>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
          Terms and Conditions
        </h1>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          Please read these short paragraphs carefully. By signing in with your Google
          account, you accept these Terms and Conditions and our Privacy Policy in full.
        </p>

        <div className="mt-6 space-y-4">
          {sections.map((section) => (
            <div
              key={section.title}
              className="rounded-[24px] bg-white/80 border border-white p-5"
            >
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {section.title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {section.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <BubblyButton variant="primary" size="md" onClick={() => onNavigate('about')}>
            <span>View Donations Page</span>
          </BubblyButton>
          <BubblyButton variant="blue" size="md" onClick={() => onNavigate('privacy')}>
            <span>Privacy Policy</span>
          </BubblyButton>
          <BubblyButton variant="white" size="md" onClick={() => onNavigate('home')}>
            <span>Return Home</span>
          </BubblyButton>
        </div>
      </section>
    </div>
  );
}
