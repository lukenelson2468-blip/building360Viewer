import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Info, X } from 'lucide-react';
import { STATUS_CONFIG } from './IsolatedBuildingView';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function countDigits(value) {
  return (value.match(/\d/g) || []).length;
}

/**
 * Enquiry form bound to the currently selected apartment record.
 * Built for backend integration via `onSubmitEnquiry(payload)` without faking delivery
 * or storing/logging personal contact data in the browser.
 */
export function ApartmentInterestForm({
  building,
  apartment,
  onSubmitEnquiry,
  onClose
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [validationError, setValidationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionFeedback, setSubmissionFeedback] = useState(null);

  const nameInputRef = useRef(null);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, [apartment?.id]);

  // Clear stale feedback if the selected apartment changes
  useEffect(() => {
    setValidationError('');
    setSubmissionFeedback(null);
  }, [apartment?.id]);

  if (!apartment) return null;

  const isSold = apartment.availability === 'sold';
  const statusMeta = STATUS_CONFIG[apartment.availability] ?? STATUS_CONFIG.unknown;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');
    setSubmissionFeedback(null);

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName) {
      setValidationError('Please enter your full name.');
      return;
    }

    const hasValidPhone = countDigits(trimmedPhone) >= 7;
    const hasValidEmail = EMAIL_PATTERN.test(trimmedEmail);

    if (!trimmedPhone && !trimmedEmail) {
      setValidationError('Please provide a phone number or an email address.');
      return;
    }

    if (trimmedEmail && !hasValidEmail) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    if (trimmedPhone && !hasValidPhone && !hasValidEmail) {
      setValidationError('Please enter a valid phone number (at least 7 digits) or email.');
      return;
    }

    const payload = {
      buildingId: building?.id ?? null,
      apartmentId: apartment.id,
      apartmentType: apartment.type,
      floorNumber: apartment.floor,
      bedrooms: apartment.bedrooms,
      bathrooms: apartment.bathrooms,
      squareFeet: apartment.area,
      availability: apartment.availability,
      name: trimmedName,
      phone: trimmedPhone,
      email: trimmedEmail,
      message: trimmedMessage,
      submittedAt: new Date().toISOString()
    };

    setIsSubmitting(true);
    try {
      const result = onSubmitEnquiry ? await onSubmitEnquiry(payload) : { delivered: false };
      if (result?.delivered) {
        setSubmissionFeedback({
          kind: 'delivered',
          text:
            result.message ||
            'Your enquiry has been received. Our team will follow up shortly.'
        });
      } else {
        setSubmissionFeedback({
          kind: 'unconfigured',
          text:
            result?.message ||
            'No enquiry endpoint is configured yet. Connect an API or CRM handler via onSubmitEnquiry to submit enquiries.'
        });
      }
    } catch {
      setValidationError('Unable to process enquiry right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      data-no-scrub="true"
      role="dialog"
      aria-modal="true"
      aria-label={isSold ? 'Enquire about similar apartments' : 'Express interest enquiry form'}
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[rgba(12,13,11,0.65)] p-3 backdrop-blur-sm sm:p-4"
    >
      <div className="glass-surface flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-3xl bg-[rgba(21,22,20,0.94)] text-[var(--brand-ivory)] shadow-[0_24px_60px_rgba(0,0,0,0.56)]">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--glass-border)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h3 className="brand-heading truncate text-sm font-semibold text-[var(--brand-ivory)] sm:text-base">
              {isSold ? 'Enquire About Similar Apartments' : 'Express Interest'}
            </h3>
            <p className="text-[11px] text-[var(--brand-muted)]">
              Reference: Unit {apartment.id} · {apartment.type}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close enquiry form"
            title="Close"
            className="glass-button !h-9 !min-h-[36px] !w-9 !min-w-[36px] rounded-full p-0"
          >
            <X className="h-4 w-4 text-current" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-5">
          {/* Selected Apartment Reference Summary */}
          <div className="rounded-2xl border border-[var(--glass-border)] bg-[rgba(245,241,231,0.03)] p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--brand-ivory)]">
                {apartment.type} · Unit {apartment.id}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[rgba(21,22,20,0.65)] px-2 py-0.5 text-[11px] font-medium text-[var(--brand-ivory)]">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: statusMeta.color }}
                  className="h-1.5 w-1.5 rounded-full"
                />
                {statusMeta.label}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--brand-muted)]">
              <span>Floor {apartment.floor}</span>
              <span>{apartment.area.toLocaleString()} sq ft</span>
              <span>
                {apartment.bedrooms} {apartment.bedrooms === 1 ? 'Bed' : 'Beds'} ·{' '}
                {apartment.bathrooms} {apartment.bathrooms === 1 ? 'Bath' : 'Baths'}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <label
                htmlFor="enquiry-full-name"
                className="mb-1 block text-[11px] font-medium text-[var(--brand-ivory)]/85"
              >
                Full name <span className="text-[var(--brand-gold)]">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="enquiry-full-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl border border-[var(--glass-border)] bg-[rgba(245,241,231,0.04)] px-2.5 py-2 text-xs text-[var(--brand-ivory)] placeholder-[var(--brand-muted)]/70 transition focus:border-[var(--brand-gold)] focus:outline-none focus:ring-1 focus:ring-[rgba(200,164,109,0.35)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="enquiry-phone"
                  className="mb-1 block text-[11px] font-medium text-[var(--brand-ivory)]/85"
                >
                  Phone number
                </label>
                <input
                  id="enquiry-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 555 010 2030"
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-[rgba(245,241,231,0.04)] px-2.5 py-2 text-xs text-[var(--brand-ivory)] placeholder-[var(--brand-muted)]/70 transition focus:border-[var(--brand-gold)] focus:outline-none focus:ring-1 focus:ring-[rgba(200,164,109,0.35)]"
                />
              </div>

              <div>
                <label
                  htmlFor="enquiry-email"
                  className="mb-1 block text-[11px] font-medium text-[var(--brand-ivory)]/85"
                >
                  Email address
                </label>
                <input
                  id="enquiry-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-[var(--glass-border)] bg-[rgba(245,241,231,0.04)] px-2.5 py-2 text-xs text-[var(--brand-ivory)] placeholder-[var(--brand-muted)]/70 transition focus:border-[var(--brand-gold)] focus:outline-none focus:ring-1 focus:ring-[rgba(200,164,109,0.35)]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="enquiry-message"
                className="mb-1 block text-[11px] font-medium text-[var(--brand-ivory)]/85"
              >
                Message (optional)
              </label>
              <textarea
                id="enquiry-message"
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  isSold
                    ? 'Let us know your preferred floor range or move-in timeline…'
                    : 'Preferred viewing time or questions…'
                }
                className="w-full resize-none rounded-xl border border-[var(--glass-border)] bg-[rgba(245,241,231,0.04)] px-2.5 py-2 text-xs text-[var(--brand-ivory)] placeholder-[var(--brand-muted)]/70 transition focus:border-[var(--brand-gold)] focus:outline-none focus:ring-1 focus:ring-[rgba(200,164,109,0.35)]"
              />
            </div>
          </div>

          {validationError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-400/40 bg-red-500/15 px-3 py-2 text-[11px] text-red-100"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-300" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          {submissionFeedback && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                submissionFeedback.kind === 'delivered'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                  : 'border-[var(--brand-gold-border-strong)] bg-[var(--glass-active)] text-[var(--brand-ivory)]'
              }`}
            >
              <Info
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                  submissionFeedback.kind === 'delivered'
                    ? 'text-emerald-300'
                    : 'text-[var(--brand-gold)]'
                }`}
                aria-hidden="true"
              />
              <span>{submissionFeedback.text}</span>
            </div>
          )}

          <div className="mt-1 flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="glass-button !min-h-[38px] px-3.5 text-xs font-medium text-[var(--brand-muted)] hover:text-[var(--brand-ivory)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-brand-primary inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl px-4 text-xs font-semibold tracking-[0.02em]"
            >
              {isSubmitting ? 'Submitting…' : 'Submit Enquiry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
