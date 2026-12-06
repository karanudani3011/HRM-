import './MouLink.css';

const MouLink = ({ mou, loading, error, accepted = false, onAcceptedChange }) => {
  if (loading) {
    return <div className="mou-link-status" role="status">Checking for the current MOU…</div>;
  }

  if (!mou) {
    return error ? <div className="mou-link-status mou-link-error" role="status">MOU is temporarily unavailable. You can continue without it.</div> : null;
  }

  return (
    <section className="mou-link-section" aria-label="Memorandum of understanding">
      <div className="mou-link-details">
        <strong>{mou.title}</strong>
        {mou.version && <span>Version {mou.version}</span>}
      </div>
      <a href={mou.view_url} target="_blank" rel="noopener noreferrer" className="mou-link-button">
        View MOU (PDF)
      </a>
      {onAcceptedChange && (
        <label className="mou-agreement-label">
          <input type="checkbox" checked={accepted} onChange={(event) => onAcceptedChange(event.target.checked)} />
          <span>I have read and agree to the MOU</span>
        </label>
      )}
    </section>
  );
};

export default MouLink;
