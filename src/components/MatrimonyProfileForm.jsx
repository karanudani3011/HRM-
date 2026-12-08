import { useState } from 'react';
import { matrimonyApi } from '../lib/matrimonyApi';
import { uploadImageToCloudinary } from '../utils/cloudinary';
import { supabase } from '../lib/supabase';

const fields = [
  ['full_name','Full name','text',true], ['email','Email','email',true], ['mobile_number','Indian mobile number','tel',true],
  ['caste','Caste / community','text'], ['dob','Date of birth','date',true], ['time_of_birth','Time of birth','time'], ['place_of_birth','Place of birth','text'],
  ['height','Height','text'], ['weight','Weight','text'], ['address','Address','text'], ['education','Education','text'],
  ['hospital_name','Hospital / clinic name','text'], ['income','Annual income','text'], ['job','Job / business','text'],
  ['father_details','Father name & occupation','text'], ['mother_details','Mother name & occupation','text'], ['brother_details','Brother details','text'], ['sister_details','Sister details','text'],
];
const initialValue = (profile = {}) => ({
  full_name:'', email:'', mobile_number:'', caste:'', dob:'', time_of_birth:'', place_of_birth:'', height:'', weight:'', address:'', education:'', hospital_name:'', income:'', job:'', father_details:'', mother_details:'', brother_details:'', sister_details:'', astrologer_match:false, habits:[], partner_expectations:'', photo_url:'', certificate_url:'', show_contact:false, ...profile,
});

const userProfileFields = ['full_name','email','mobile_number','caste','dob','time_of_birth','place_of_birth','height','weight','address','education','hospital_name','income','job','father_details','mother_details','brother_details','sister_details','astrologer_match','habits','partner_expectations','photo_url','certificate_url','show_contact'];

export default function MatrimonyProfileForm({ initialProfile, onSubmit, busy = false, emailLocked = false, submitLabel = 'Save profile', uploadCertificate, consent, onConsentChange, canSubmit, userMode = false }) {
  const [profile, setProfile] = useState(() => initialValue(initialProfile));
  const [photoFile, setPhotoFile] = useState(null);
  const [certificateFile, setCertificateFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const habits = ['Non-Smoker','Non-Drinker','Vegetarian','Occasionally Non-Veg','Fitness Enthusiast'];
  const set = (key, value) => setProfile(current => ({ ...current, [key]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!profile.full_name.trim()) nextErrors.full_name = 'Enter your full name.';
    if (!/^(?:\+91|91)?[6-9]\d{9}$/.test(profile.mobile_number.replace(/[\s-]/g, ''))) nextErrors.mobile_number = 'Enter a valid Indian mobile number.';
    if (!/^\S+@\S+\.\S+$/.test(profile.email)) nextErrors.email = 'Enter a valid email address.';
    if (!profile.dob) nextErrors.dob = 'Select your date of birth.';
    else if (new Date(profile.dob) > new Date()) nextErrors.dob = 'Date of birth cannot be in the future.';
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }
    const submitError = canSubmit?.();
    if (submitError) { setUploadError(submitError); return; }
    setErrors({}); setUploadError(''); setUploading(true);
    try {
      const payload = { ...profile };
      if (photoFile) {
        if (!['image/jpeg','image/png'].includes(photoFile.type)) throw new Error('Photo must be a JPG or PNG image.');
        payload.photo_url = await uploadImageToCloudinary(photoFile);
      }
      if (certificateFile) {
        if (!['application/pdf','image/jpeg','image/png'].includes(certificateFile.type)) throw new Error('Certificate must be a PDF, JPG or PNG file.');
        if (uploadCertificate) payload.certificate_url = await uploadCertificate(certificateFile);
        else {
          const { path, token } = await matrimonyApi('upload_url', { ext: certificateFile.name.split('.').pop().toLowerCase() });
          const { error } = await supabase.storage.from('matrimony-certificates').uploadToSignedUrl(path, token, certificateFile, { contentType: certificateFile.type, upsert: true });
          if (error) throw error;
          payload.certificate_url = path;
        }
      }
      const submission = userMode ? Object.fromEntries(userProfileFields.map(key => [key, payload[key]])) : payload;
      await onSubmit(submission);
    } catch (error) {
      setUploadError(error.message || 'Could not save this profile.');
    } finally { setUploading(false); }
  };

  return <form className="mat-profile-form" onSubmit={handleSubmit}>
    <div className="mat-form-section"><h3>Profile photo</h3><label className="mat-file"><span>{photoFile?.name || 'Choose a JPG or PNG photo (max 5 MB)'}</span><input type="file" accept="image/jpeg,image/png" onChange={e => { const file=e.target.files?.[0]; if (file && file.size > 5*1024*1024) { setUploadError('Photo must be 5 MB or smaller.'); return; } setPhotoFile(file || null); }} /></label>{profile.photo_url && !photoFile && <img className="mat-current-photo" src={profile.photo_url} alt="Profile" />}</div>
    <div className="mat-form-grid">
      {fields.slice(0,14).map(([key,label,type,required]) => <label className="mat-field" key={key}>{label}{required && <span aria-hidden="true"> *</span>}<input type={type} required={required} value={profile[key] || ''} disabled={key==='email' && emailLocked} onChange={e => set(key,e.target.value)} />{errors[key] && <small className="mat-field-error">{errors[key]}</small>}</label>)}
    </div>
    <label className="mat-field mat-full">Certificate / degree document <span className="mat-muted">(PDF, JPG or PNG; max 5 MB)</span><input type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => { const file=e.target.files?.[0]; if (file && file.size > 5*1024*1024) { setUploadError('Certificate must be 5 MB or smaller.'); return; } setCertificateFile(file || null); }} /></label>
    <div className="mat-form-section"><h3>Family details</h3><div className="mat-form-grid">{fields.slice(14).map(([key,label]) => <label className="mat-field" key={key}>{label}<input value={profile[key] || ''} onChange={e=>set(key,e.target.value)} /></label>)}</div></div>
    <label className="mat-check"><input type="checkbox" checked={!!profile.astrologer_match} onChange={e=>set('astrologer_match',e.target.checked)} /> Astrologer match required</label>
    <fieldset className="mat-habits"><legend>Habits</legend>{habits.map(habit=><label key={habit}><input type="checkbox" checked={profile.habits?.includes(habit)} onChange={()=>set('habits',profile.habits?.includes(habit)?profile.habits.filter(item=>item!==habit):[...(profile.habits||[]),habit])}/>{habit}</label>)}</fieldset>
    <label className="mat-field mat-full">Partner expectations<textarea rows="4" maxLength="2000" value={profile.partner_expectations || ''} onChange={e=>set('partner_expectations',e.target.value)} /></label>
    {initialProfile && <label className="mat-check"><input type="checkbox" checked={!!profile.show_contact} onChange={e=>set('show_contact',e.target.checked)} /> Allow my contact details to be shown after a match is accepted</label>}
    {onConsentChange && <label className="mat-check mat-consent"><input type="checkbox" checked={!!consent} onChange={e=>onConsentChange(e.target.checked)}/> I agree to the <a href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a> and profile verification.</label>}
    {uploadError && <p className="mat-error" role="alert">{uploadError}</p>}
    <button className="mat-button mat-button-primary" disabled={busy || uploading}>{busy || uploading ? 'Saving…' : submitLabel}</button>
  </form>;
}
