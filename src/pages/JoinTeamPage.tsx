import { Heart, Mail, Users } from 'lucide-react';
import { BubblyButton } from '../components/BubblyButton';
import { WhatsAppButton } from '../components/WhatsAppButton';
import { SUPPORT_EMAIL } from '../types';

export function JoinTeamPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-6 pb-10">
      <section className="glass-bubble w-full max-w-3xl rounded-[40px] p-7 sm:p-12 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 to-blue-500 text-white shadow-lg">
          <Users className="h-7 w-7" />
        </div>

        <h1 className="mt-5 text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
          Join the DeepGenaAi Team
        </h1>

        <div className="mt-5 space-y-4 mx-auto max-w-xl text-sm sm:text-base text-slate-600 leading-relaxed">
          <p>
            We are building something exciting and we are looking for friendly, passionate
            people to join our team!
          </p>
          <p>
            We welcome helpers who can assist us with getting hold of funds, sharing smart
            advice, and offering ongoing support as we move toward our 2030 goal.
          </p>
          <p className="rounded-[24px] bg-violet-50/80 border border-white p-4 text-slate-700 text-sm">
            People who join are simply helping us and supporting the project. You are not
            running a business or making an investment. Everything stays lawful, kind, and
            safe for everyone involved.
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center gap-4">
          <a href={`mailto:${SUPPORT_EMAIL}?subject=Join%20the%20DeepGenaAi%20Team`}>
            <BubblyButton variant="primary" size="lg">
              <Heart className="h-5 w-5" />
              <span>Join Us</span>
            </BubblyButton>
          </a>

          <div className="rounded-[24px] bg-white/85 border border-white px-6 py-3 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Contact our team on Gmail</p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-1 inline-flex items-center gap-2 text-base font-bold font-mono text-blue-700 hover:underline"
            >
              <Mail className="h-4 w-4" />
              <span>{SUPPORT_EMAIL}</span>
            </a>
          </div>

          <WhatsAppButton size="md" />
        </div>
      </section>
    </div>
  );
}
