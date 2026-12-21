// Two-language strings: every UI string is written as tr('svenska', 'english').
// Swedish is the default; the active language is stored in settings.
let lang = localStorage.getItem('mfpb.lang') || 'sv';
export const getLang = () => lang;
export const setLangGlobal = (l) => { lang = l; localStorage.setItem('mfpb.lang', l); document.documentElement.lang = l; };
export const tr = (sv, en) => (lang === 'en' ? en ?? sv : sv);
export const locale = () => (lang === 'en' ? 'en-GB' : 'sv-SE');

const ERRORS = {
  invalid_credentials: ['Fel e-post eller lösenord', 'Wrong email or password'],
  demo_account: ['Demokontot delas av alla och kan inte ändras eller raderas', 'The demo account is shared and cannot be changed or deleted'],
  invalid_email: ['Ogiltig e-postadress', 'Invalid email address'],
  invalid_username: ['Användarnamn: 3–24 tecken, bokstäver, siffror, _ . -', 'Username: 3–24 chars, letters, digits, _ . -'],
  weak_password: ['Lösenordet måste vara minst 8 tecken', 'Password must be at least 8 characters'],
  taken: ['Upptaget – välj något annat', 'Already taken – choose another'],
  offline: ['Ingen anslutning', 'No connection'],
  rate_limited: ['För många försök, vänta en stund', 'Too many attempts, please wait'],
  species_not_allowed: ['Arten ingår inte i tävlingen', 'Species not allowed in this competition'],
  below_min_length: ['Fisken är under minimimåttet', 'Fish is below the minimum length'],
  outside_window: ['Fångsten är utanför tävlingsperioden', 'Catch is outside the competition window'],
  photo_required: ['Tävlingen kräver foto på fångsten', 'This competition requires a photo'],
  already_entered: ['Fångsten är redan anmäld', 'Catch already entered'],
  not_participant: ['Du måste gå med i tävlingen först', 'Join the competition first'],
  competition_full: ['Tävlingen är fullbokad', 'Competition is full'],
  competition_ended: ['Tävlingen är avslutad', 'Competition has ended'],
  invite_required: ['Gruppen kräver inbjudan', 'Invitation required'],
  private: ['Informationen är privat', 'This information is private'],
  private_competition: ['Privat tävling – inbjudan krävs', 'Private competition – invitation required'],
  external_registration: ['Anmälan sker hos arrangören', 'Register with the organiser'],
  file_too_large: ['Filen är för stor (max 60 MB)', 'File too large (max 60 MB)'],
  invalid_catch: ['Kontrollera art, vikt och längd', 'Check species, weight and length'],
  invalid_competition: ['Fyll i namn, start och slut', 'Fill in name, start and end'],
  banned: ['Kontot är avstängt', 'Account suspended'],
};
export const errText = (e) => { const m = ERRORS[e?.code || e]; return m ? tr(m[0], m[1]) : tr('Något gick fel', 'Something went wrong'); };
