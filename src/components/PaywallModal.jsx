import { useState } from 'react';
import { matrimonyApi, matrimonyToast } from '../lib/matrimonyApi';

export default function PaywallModal({ credits, userEmail, profileName, onClose, onCreditsUpdated }) {
  const [refreshing, setRefreshing] = useState(false);

  if (!credits) return null;

  const price = credits.price ?? '';
  const packCalls = credits.pack_calls ?? '';
  const whatsappRaw = String(credits.whatsapp || '').replace(/\D/g, '');
  const whatsappDisplay = credits.whatsapp || '';
  const waText = encodeURIComponent(
    `Hello, I have paid Rs ${price} for HRM Doctor Matrimonial video calls. My registered email: ${userEmail || ''}. Name: ${profileName || ''}. Screenshot attached.`
  );
  const waUrl = whatsappRaw ? `https://wa.me/${whatsappRaw}?text=${waText}` : '#';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const updated = await matrimonyApi('call_credits');
      onCreditsUpdated?.(updated);
      if ((updated?.remaining ?? 0) > 0) {
        matrimonyToast('Video call credits updated!', 'success');
        onClose();
      } else {
        matrimonyToast('Credits not added yet. Please wait for admin confirmation.');
      }
    } catch (err) {
      matrimonyToast(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="mat-paywall-overlay" role="dialog" aria-modal="true" aria-labelledby="paywall-title">
      <div className="mat-paywall-card">
        <button type="button" className="mat-paywall-close" onClick={onClose} aria-label="Close paywall">✕</button>
        <h2 id="paywall-title">Free video calls finished</h2>
        <p className="mat-paywall-desc">
          You have used your free video calls. Upgrade for <strong>Rs {price}</strong> to get <strong>{packCalls}</strong> more video calls.
        </p>

        <div className="mat-paywall-qr-wrap">
          <img src="/payment-qr.png" alt="Payment QR Code" className="mat-paywall-qr" />
          <div className="mat-paywall-amount">Amount: Rs {price}</div>
        </div>

        <ol className="mat-paywall-steps">
          <li>Scan the QR and pay Rs {price}.</li>
          <li>Send the payment screenshot on WhatsApp to <strong>{whatsappDisplay}</strong>.</li>
          <li>Admin will add your video calls, usually within a few hours.</li>
        </ol>

        <div className="mat-paywall-actions">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mat-button mat-button-primary"
          >
            Send screenshot on WhatsApp
          </a>
          <button
            type="button"
            className="mat-button"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            {refreshing ? 'Refreshing…' : 'I have paid, refresh'}
          </button>
        </div>
      </div>
    </div>
  );
}
