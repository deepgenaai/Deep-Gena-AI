import { MessageCircle } from 'lucide-react';
import { WHATSAPP_CHANNEL_URL } from '../types';
import { BubblyButton } from './BubblyButton';

export function WhatsAppButton({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <a
      href={WHATSAPP_CHANNEL_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex"
    >
      <BubblyButton variant="green" size={size}>
        <MessageCircle className="h-4 w-4" />
        <span>Check Our WhatsApp Channel</span>
      </BubblyButton>
    </a>
  );
}
