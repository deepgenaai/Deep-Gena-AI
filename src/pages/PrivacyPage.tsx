import { Lock, Mail } from 'lucide-react';
import { BubblyButton } from '../components/BubblyButton';
import { AppRoute, SUPPORT_EMAIL } from '../types';

interface PrivacyPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function PrivacyPage({ onNavigate }: PrivacyPageProps) {
  const sections = [
    {
      title: '1. Data We Collect',
      body: 'When you use DeepGenaAi, we collect your Google account email, your profile name, uploaded donation confirmation screenshots, your referral link choice, withdrawal wallet addresses you enter, and activity timestamps such as Terms acceptance time.',
    },
    {
      title: '2. Why We Collect Your Data',
      body: 'We collect this information strictly to verify USDT donations, manage your account tier, send daily gifts, process withdrawal requests, credit referral rewards, and keep the platform safe from spam or abuse.',
    },
    {
      title: '3. We Never Sell Your Data',
      body: 'We do not sell, rent, or trade your personal data to third parties or advertisers.',
    },
    {
      title: '4. Secure Storage and Admin Access',
      body: 'Your account details and payment screenshots are stored securely in our protected database with strict access rules. Screenshots and account records can only be viewed by the official admin email address ' + SUPPORT_EMAIL + ' and by you for your own account.',
    },
    {
      title: '5. Account Deletion',
      body: 'You can delete your account at any time using the Delete Account button inside your private User Dashboard. Your personal profile and referral link are removed immediately, except records that must remain for legal, accounting, or abuse protection.',
    },
    {
      title: '6. Cookies and Local Storage',
      body: 'We use secure session storage, cookies, and browser local storage to keep your Google sign in session active, remember your referral link arrival, prevent rapid duplicate submissions, and protect your session with automatic sign out after inactivity.',
    },
    {
      title: '7. Privacy Questions',
      body: 'If you have any questions about your data or privacy, contact us directly at ' + SUPPORT_EMAIL + '.',
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-6 pb-8 max-w-4xl mx-auto w-full">
      <section className="glass-bubble rounded-[36px] p-6 sm:p-10">
        <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
          <Lock className="h-4 w-4" />
          <span>Data Protection</span>
        </div>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          Your privacy matters to us. By signing in with Google, you accept both our
          Terms and Conditions and this Privacy Policy.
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
          <a href={`mailto:${SUPPORT_EMAIL}`}>
            <BubblyButton variant="purple" size="md">
              <Mail className="h-4 w-4" />
              <span>Email Privacy Support</span>
            </BubblyButton>
          </a>
          <BubblyButton variant="white" size="md" onClick={() => onNavigate('terms')}>
            <span>Read Terms</span>
          </BubblyButton>
        </div>
      </section>
    </div>
  );
}
