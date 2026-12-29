import { ChangeEvent, useState } from 'react';
import { AlertTriangle, Check, Copy, ImagePlus, UploadCloud, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DONATION_TIERS,
  DonationTierName,
  DonationTierSpec,
  OFFICIAL_PAYMENT_ADDRESS,
  SUPPORT_EMAIL,
} from '../types';
import { compressScreenshot } from '../utils/compressImage';
import { checkCooldown, stampCooldown } from '../utils/rateLimit';
import { BubblyButton } from './BubblyButton';

interface DonateModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTier?: DonationTierName;
  isAuthenticated: boolean;
  programClosed: boolean;
  onSignIn: () => Promise<void>;
  onSubmitDonation: (
    tierSpec: DonationTierSpec,
    screenshotDataUrl: string,
    screenshotName: string
  ) => Promise<void>;
}

export function DonateModal({
  isOpen,
  onClose,
  initialTier = 'Standard',
  isAuthenticated,
  programClosed,
  onSignIn,
  onSubmitDonation,
}: DonateModalProps) {
  const [selectedName, setSelectedName] = useState<DonationTierName>(initialTier);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [screenshotName, setScreenshotName] = useState<string>('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedTier =
    DONATION_TIERS.find((t) => t.name === selectedName) ?? DONATION_TIERS[1];

  async function handleCopyAddress() {
    try {
      await navigator.clipboard.writeText(OFFICIAL_PAYMENT_ADDRESS);
      setCopiedAddr(true);
      window.setTimeout(() => setCopiedAddr(false), 2000);
    } catch {
      setCopiedAddr(false);
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressScreenshot(file);
      setScreenshotDataUrl(compressed);
      setScreenshotName(file.name.slice(0, 120));
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Invalid screenshot image.');
      setScreenshotDataUrl(null);
      setScreenshotName('');
    } finally {
      setCompressing(false);
    }
  }

  async function handleSubmit() {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (programClosed) {
      setErrorMsg('The $200,000 target has been reached and this program is now closed.');
      return;
    }

    if (!isAuthenticated) {
      await onSignIn();
      return;
    }

    const waitSeconds = checkCooldown('donation_upload', 20000);
    if (waitSeconds > 0) {
      setErrorMsg(`Please wait ${waitSeconds} seconds before submitting another donation proof.`);
      return;
    }

    if (!screenshotDataUrl || !screenshotName) {
      setErrorMsg('Please upload a payment screenshot before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitDonation(selectedTier, screenshotDataUrl, screenshotName);
      stampCooldown('donation_upload');
      setSuccessMsg(
        `Your ${selectedTier.label} ($${selectedTier.amount} USDT) donation and screenshot are pending Admin approval.`
      );
      setScreenshotDataUrl(null);
      setScreenshotName('');
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Could not submit donation confirmation.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/30 backdrop-blur-md p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Submit donation and screenshot"
    >
      <div className="glass-bubble relative my-6 w-full max-w-2xl rounded-[34px] p-6 sm:p-8 text-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-violet-700">Donation Confirmation</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">
              Support DeepGenaAi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close donation dialog"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 hover:bg-violet-50 border border-violet-100 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step 1 */}
        <div className="mt-5 rounded-[24px] bg-white/85 border border-violet-100 p-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
            <div className="shrink-0 rounded-2xl bg-white p-2.5 border border-violet-100 shadow-sm">
              <QRCodeSVG
                value={OFFICIAL_PAYMENT_ADDRESS}
                size={96}
                bgColor="#FFFFFF"
                fgColor="#312E81"
                level="M"
              />
            </div>
            <div className="flex-1 min-w-0 w-full">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800">
                  Step 1: Send USDT to our official address
                </p>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                  USDT only
                </span>
              </div>
              <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
                <code className="flex-1 break-all rounded-2xl bg-violet-50/70 border border-violet-100 px-3.5 py-2.5 text-xs text-slate-900">
                  {OFFICIAL_PAYMENT_ADDRESS}
                </code>
                <BubblyButton variant="purple" size="sm" onClick={() => void handleCopyAddress()}>
                  {copiedAddr ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedAddr ? 'Copied' : 'Copy Address'}</span>
                </BubblyButton>
              </div>
              <div className="mt-2.5 rounded-2xl bg-amber-50/90 border border-amber-200 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-900">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Network note: send USDT on TRC20 or ERC20 only. Always double check the wallet address before sending.
                </span>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Official Gmail:{' '}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="underline text-blue-700">
                  {SUPPORT_EMAIL}
                </a>
              </p>
            </div>
          </div>
        </div>

        {/* Step 2 */}
        <div className="mt-5">
          <p className="text-xs font-semibold text-slate-800 mb-2">
            Step 2: Select the account tier you paid for
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {DONATION_TIERS.map((tier) => {
              const active = tier.name === selectedName;
              return (
                <button
                  key={tier.name}
                  type="button"
                  onClick={() => {
                    setSelectedName(tier.name);
                    setSuccessMsg(null);
                  }}
                  className={`text-left rounded-[24px] p-4 transition-all border cursor-pointer ${
                    active
                      ? 'bg-gradient-to-br from-violet-600 to-blue-600 text-white border-transparent shadow-lg scale-[1.02]'
                      : 'bg-white/85 text-slate-900 border-violet-100 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium opacity-85">{tier.label}</span>
                    {active ? <Check className="h-4 w-4" /> : null}
                  </div>
                  <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums">
                    ${tier.amount}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3 */}
        <div className="mt-5">
          <p className="text-xs font-semibold text-slate-800 mb-2">
            Step 3: Upload your payment screenshot
          </p>
          <label className="flex flex-col items-center justify-center rounded-[24px] border-2 border-dashed border-violet-200 bg-white/80 px-4 py-5 text-center hover:bg-violet-50/40 transition-colors cursor-pointer">
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            {screenshotDataUrl ? (
              <div className="flex flex-col items-center gap-2">
                <img
                  src={screenshotDataUrl}
                  alt="Uploaded payment screenshot preview"
                  className="max-h-36 rounded-2xl border border-violet-100 object-contain"
                />
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {screenshotName} (click to replace)
                </span>
              </div>
            ) : (
              <>
                <UploadCloud className="h-7 w-7 text-violet-600" />
                <p className="mt-2 text-xs font-semibold text-slate-800">
                  {compressing ? 'Preparing screenshot...' : 'Click to upload payment screenshot'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  PNG, JPG, or WebP supported
                </p>
              </>
            )}
          </label>
        </div>

        {errorMsg ? (
          <p className="mt-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800">
            {errorMsg}
          </p>
        ) : null}

        {successMsg ? (
          <p className="mt-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-900">
            {successMsg}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-violet-100">
          <p className="text-[11px] text-slate-600 max-w-xs leading-relaxed">
            Voluntary donation only, not an investment. All donations are non refundable and pending until Admin approves them.
          </p>
          <BubblyButton
            variant="primary"
            size="md"
            disabled={submitting || compressing || programClosed}
            onClick={() => void handleSubmit()}
          >
            <span>
              {submitting
                ? 'Submitting...'
                : isAuthenticated
                  ? `Submit $${selectedTier.amount} Proof`
                  : 'Sign In with Google'}
            </span>
          </BubblyButton>
        </div>
      </div>
    </div>
  );
}
