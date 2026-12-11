export const FICTIONAL_CLUBS = [
  { id: 'man-red', name: 'Redford Athletic', shortName: 'RED', league: 'Albion Premier', primaryColor: '#d92638', secondaryColor: '#f8fafc' },
  { id: 'man-sky', name: 'Eastside Sky FC', shortName: 'SKY', league: 'Albion Premier', primaryColor: '#56b4e9', secondaryColor: '#0f172a' },
  { id: 'mersey', name: 'Portside Reds', shortName: 'PRT', league: 'Albion Premier', primaryColor: '#b91c1c', secondaryColor: '#fbbf24' },
  { id: 'north-lon', name: 'Highbury Cannon', shortName: 'HBC', league: 'Albion Premier', primaryColor: '#ef4444', secondaryColor: '#ffffff' },
  { id: 'madrid-w', name: 'Castilla Royal', shortName: 'CAS', league: 'Iberia Primera', primaryColor: '#f8fafc', secondaryColor: '#f59e0b' },
  { id: 'catalonia', name: 'Catalonia Blau', shortName: 'CAT', league: 'Iberia Primera', primaryColor: '#1d4ed8', secondaryColor: '#be123c' },
  { id: 'atleti-m', name: 'Metropolitano FC', shortName: 'MET', league: 'Iberia Primera', primaryColor: '#dc2626', secondaryColor: '#f8fafc' },
  { id: 'milan-r', name: 'Lombardia Devils', shortName: 'LOM', league: 'Calcio Azzurro', primaryColor: '#dc2626', secondaryColor: '#111827' },
  { id: 'inter-m', name: 'Navigli Nerazzurri', shortName: 'NAV', league: 'Calcio Azzurro', primaryColor: '#2563eb', secondaryColor: '#0f172a' },
  { id: 'turin-bw', name: 'Piemonte Zebra', shortName: 'PIE', league: 'Calcio Azzurro', primaryColor: '#f8fafc', secondaryColor: '#111827' },
  { id: 'bavaria', name: 'Bavaria Star FC', shortName: 'BAV', league: 'Europa Continental', primaryColor: '#e11d48', secondaryColor: '#f8fafc' },
  { id: 'paris-s', name: 'Seine Saint-Bleu', shortName: 'SSB', league: 'Europa Continental', primaryColor: '#1e3a8a', secondaryColor: '#ef4444' },
];

export const CLUB_MAP = Object.fromEntries(FICTIONAL_CLUBS.map((club) => [club.id, club]));

export const DEFAULT_STRIKER = {
  id: 'rookie-9',
  name: 'Alex Striker',
  clubId: 'man-red',
  position: 'FWD',
  rating: 75,
  rarity: 'bronze',
  number: 9,
  skinTone: '#e8b48a',
  hairColor: '#261b14',
  celebration: 'Arms Wide',
  bio: 'Academy graduate stepping up to the penalty spot under the floodlights.',
  isStrikerAvatar: true,
};

export const LEGEND_STRIKERS = [
  { id: 'leg-messini', name: 'Leo Messini', clubId: 'catalonia', position: 'FWD', rating: 96, rarity: 'legend', number: 10, skinTone: '#f1c29b', hairColor: '#3b2718', celebration: 'Sky Point', bio: 'Left-footed wizard famous for bending penalties into the postage stamp.', isStrikerAvatar: true },
  { id: 'leg-ronaldi', name: 'Cris Ronaldi', clubId: 'madrid-w', position: 'FWD', rating: 95, rarity: 'legend', number: 7, skinTone: '#dfa378', hairColor: '#1b1410', celebration: 'Power Leap', bio: 'Powerhouse forward who thrives on high-pressure spot kicks.', isStrikerAvatar: true },
  { id: 'leg-mbappex', name: 'Kylian Mbappex', clubId: 'paris-s', position: 'FWD', rating: 94, rarity: 'legend', number: 7, skinTone: '#8d5524', hairColor: '#111111', celebration: 'Crossed Arms', bio: 'Supersonic finisher with ice-cold composure from 12 yards.', isStrikerAvatar: true },
  { id: 'leg-zidanio', name: 'Zizou Zidanio', clubId: 'madrid-w', position: 'MID', rating: 95, rarity: 'legend', number: 5, skinTone: '#e5b892', hairColor: '#4b3b30', celebration: 'Crown Bow', bio: 'Midfield maestro who invented elegance on the biggest stage.', isStrikerAvatar: true },
  { id: 'leg-pelezinho', name: 'O Rei Pelezinho', clubId: 'catalonia', position: 'FWD', rating: 97, rarity: 'legend', number: 10, skinTone: '#6f4022', hairColor: '#141414', celebration: 'Fist Pump', bio: 'Three-time world icon whose name is synonymous with pure joy.', isStrikerAvatar: true },
  { id: 'leg-maradoni', name: 'Diego Maradoni', clubId: 'milan-r', position: 'MID', rating: 96, rarity: 'legend', number: 10, skinTone: '#d9a075', hairColor: '#181414', celebration: 'Stadium Roar', bio: 'Unpredictable playmaker capable of dribbling past an entire XI.', isStrikerAvatar: true },
  { id: 'leg-henrix', name: 'Titi Henrix', clubId: 'north-lon', position: 'FWD', rating: 93, rarity: 'legend', number: 14, skinTone: '#7c4c29', hairColor: '#121212', celebration: 'Knee Slide', bio: 'Silky Highbury legend who invented the effortless far-post curl.', isStrikerAvatar: true },
  { id: 'leg-nazario', name: 'Ronie Fenomeno', clubId: 'inter-m', position: 'FWD', rating: 95, rarity: 'legend', number: 9, skinTone: '#b57b4f', hairColor: '#111111', celebration: 'Finger Wag', bio: 'Explosive number nine who left keepers guessing every single time.', isStrikerAvatar: true },
  { id: 'leg-haalando', name: 'Erling Haalando', clubId: 'man-sky', position: 'FWD', rating: 92, rarity: 'legend', number: 9, skinTone: '#f4d1b4', hairColor: '#e5c158', celebration: 'Zen Sit', bio: 'Nordic goal machine who blasts penalties through the net.', isStrikerAvatar: true },
  { id: 'leg-bellingo', name: 'Jude Bellingo', clubId: 'madrid-w', position: 'MID', rating: 91, rarity: 'legend', number: 5, skinTone: '#b07b54', hairColor: '#151515', celebration: 'Wide Stance', bio: 'Box-to-box talisman built for stoppage-time drama.', isStrikerAvatar: true },
  { id: 'leg-yamalo', name: 'Lamine Yamalo', clubId: 'catalonia', position: 'FWD', rating: 90, rarity: 'legend', number: 19, skinTone: '#c88d61', hairColor: '#181414', celebration: 'Crown Tap', bio: 'Fearless teenage winger whipping curled strikes into the top corner.', isStrikerAvatar: true },
  { id: 'leg-dinho', name: 'Ronnie Magico', clubId: 'milan-r', position: 'FWD', rating: 94, rarity: 'legend', number: 80, skinTone: '#a56e43', hairColor: '#191410', celebration: 'Samba Dance', bio: 'Smiling street-football genius who plays every match like a carnival.', isStrikerAvatar: true },
];

export const CLUB_PLAYER_CARDS = [
  // Gold
  { id: 'g-salaho', name: 'Mo Salaho', clubId: 'mersey', position: 'FWD', rating: 89, rarity: 'gold', number: 11, skinTone: '#c68d60', hairColor: '#1b1716', celebration: 'Tree Pose', bio: 'Clinical winger cutting inside from the right flank.', isStrikerAvatar: true },
  { id: 'g-debruyn', name: 'Kev De Bruynec', clubId: 'man-sky', position: 'MID', rating: 89, rarity: 'gold', number: 17, skinTone: '#f5d2b8', hairColor: '#d98a47', celebration: 'Salute', bio: 'Pinpoint passer who sees lanes nobody else can.' },
  { id: 'g-vinix', name: 'Vini Juninho', clubId: 'madrid-w', position: 'FWD', rating: 89, rarity: 'gold', number: 7, skinTone: '#7c4c29', hairColor: '#111111', celebration: 'Corner Dance', bio: 'Electric dribbler dancing past full-backs.', isStrikerAvatar: true },
  { id: 'g-sakao', name: 'Buka Sakao', clubId: 'north-lon', position: 'FWD', rating: 87, rarity: 'gold', number: 7, skinTone: '#744323', hairColor: '#111111', celebration: 'Knee Slide', bio: 'Starboy winger with a velvet left foot.', isStrikerAvatar: true },
  { id: 'g-kanex', name: 'Harry Kanex', clubId: 'bavaria', position: 'FWD', rating: 89, rarity: 'gold', number: 9, skinTone: '#f2ccb0', hairColor: '#8f6944', celebration: 'Fist Air', bio: 'Deadly marksman who drops deep to spray passes.', isStrikerAvatar: true },
  { id: 'g-brunof', name: 'Bruno Fernandex', clubId: 'man-red', position: 'MID', rating: 87, rarity: 'gold', number: 8, skinTone: '#e8bc96', hairColor: '#2d221c', celebration: 'Ear Cup', bio: 'Hop-step penalty specialist and relentless creator.', isStrikerAvatar: true },
  { id: 'g-vandijk', name: 'Virgil Van Dyko', clubId: 'mersey', position: 'DEF', rating: 88, rarity: 'gold', number: 4, skinTone: '#b07b54', hairColor: '#1a1614', celebration: 'Chest Tap', bio: 'Towering centre-back who commands the aerial box.' },
  { id: 'g-pedrix', name: 'Pedri Gonzalio', clubId: 'catalonia', position: 'MID', rating: 86, rarity: 'gold', number: 8, skinTone: '#efc6a4', hairColor: '#2a1f19', celebration: 'Specs', bio: 'Press-resistant tempo controller in midfield.' },
  { id: 'g-lautaro', name: 'Lautaro Torix', clubId: 'inter-m', position: 'FWD', rating: 88, rarity: 'gold', number: 10, skinTone: '#e4b792', hairColor: '#201815', celebration: 'Bull Horns', bio: 'Relentless pressing forward with fierce finishing.', isStrikerAvatar: true },
  { id: 'g-leao', name: 'Rafa Leaox', clubId: 'milan-r', position: 'FWD', rating: 86, rarity: 'gold', number: 10, skinTone: '#7f4f2b', hairColor: '#141414', celebration: 'Surf Wave', bio: 'Gliding winger who accelerates in two strides.', isStrikerAvatar: true },
  { id: 'g-griez', name: 'Anto Griezmo', clubId: 'atleti-m', position: 'FWD', rating: 87, rarity: 'gold', number: 7, skinTone: '#f2ccb0', hairColor: '#b58d52', celebration: 'Victory Hop', bio: 'Creative forward linking midfield and attack.', isStrikerAvatar: true },
  { id: 'g-musiala', name: 'Jamal Musialo', clubId: 'bavaria', position: 'MID', rating: 87, rarity: 'gold', number: 42, skinTone: '#b68055', hairColor: '#191514', celebration: 'Arms Wide', bio: 'Velvet-footed dribbler slipping through tight boxes.' },
  { id: 'g-alisson', name: 'Ali Beckero', clubId: 'mersey', position: 'GK', rating: 88, rarity: 'gold', number: 1, skinTone: '#e8bc96', hairColor: '#4c3424', celebration: 'Salute', bio: 'Sweeper keeper dominant in one-on-one duels.' },
  { id: 'g-courtois', name: 'Thibaut Courto', clubId: 'madrid-w', position: 'GK', rating: 88, rarity: 'gold', number: 1, skinTone: '#f2ccb0', hairColor: '#4f3a2a', celebration: 'Arms Wide', bio: 'Giant shot-stopper covering every corner.' },

  // Silver
  { id: 's-foden', name: 'Phil Fodeno', clubId: 'man-sky', position: 'MID', rating: 83, rarity: 'silver', number: 47, skinTone: '#f3ceb1', hairColor: '#3a2c22', celebration: 'Knee Slide', bio: 'Quick-turning playmaker dangerous at the edge of the box.' },
  { id: 's-odegaard', name: 'Marti Odegardo', clubId: 'north-lon', position: 'MID', rating: 83, rarity: 'silver', number: 8, skinTone: '#f6d6bc', hairColor: '#d9b566', celebration: 'Arms Wide', bio: 'Captain orchestrating attacks with disguised through balls.' },
  { id: 's-barella', name: 'Nico Barellix', clubId: 'inter-m', position: 'MID', rating: 83, rarity: 'silver', number: 23, skinTone: '#eac09d', hairColor: '#3a281d', celebration: 'Salute', bio: 'Tireless engine covering every blade of grass.' },
  { id: 's-theo', name: 'Theo Hernando', clubId: 'milan-r', position: 'DEF', rating: 83, rarity: 'silver', number: 19, skinTone: '#eec4a2', hairColor: '#d8c57c', celebration: 'Knee Slide', bio: 'Turbocharged left-back bombing down the touchline.' },
  { id: 's-vlaho', name: 'Dusan Vlahovix', clubId: 'turin-bw', position: 'FWD', rating: 82, rarity: 'silver', number: 9, skinTone: '#f1c7a6', hairColor: '#2e221b', celebration: 'Salute', bio: 'Left-footed target striker with thunderous volleys.', isStrikerAvatar: true },
  { id: 's-yildiz', name: 'Kenan Yildizo', clubId: 'turin-bw', position: 'FWD', rating: 80, rarity: 'silver', number: 10, skinTone: '#e8bc96', hairColor: '#221a16', celebration: 'Crown Tap', bio: 'Inventive young attacker wearing the iconic ten.' },
  { id: 's-rash', name: 'Marc Rashfordo', clubId: 'man-red', position: 'FWD', rating: 81, rarity: 'silver', number: 10, skinTone: '#88542f', hairColor: '#141414', celebration: 'Temple Point', bio: 'Direct wide forward cutting in to unleash knuckleballs.' },
  { id: 's-kimmich', name: 'Josh Kimmicho', clubId: 'bavaria', position: 'MID', rating: 83, rarity: 'silver', number: 6, skinTone: '#f4ceb0', hairColor: '#765536', celebration: 'Arms Wide', bio: 'Vocal leader pinging diagonals from deep.' },
  { id: 's-oblak', name: 'Jan Oblakio', clubId: 'atleti-m', position: 'GK', rating: 83, rarity: 'silver', number: 13, skinTone: '#f0c7a8', hairColor: '#3a2a1e', celebration: 'Salute', bio: 'Wall between the sticks with razor-sharp reflexes.' },
  { id: 's-dembele', name: 'Ous Dembelex', clubId: 'paris-s', position: 'FWD', rating: 82, rarity: 'silver', number: 10, skinTone: '#7a4b29', hairColor: '#111111', celebration: 'Backflip', bio: 'Two-footed trickster keeping defenders off balance.' },
  { id: 's-gavi', name: 'Pab Gavino', clubId: 'catalonia', position: 'MID', rating: 81, rarity: 'silver', number: 6, skinTone: '#eec4a2', hairColor: '#33241c', celebration: 'Knee Slide', bio: 'Fierce young midfielder snapping into every tackle.' },
  { id: 's-alvarez', name: 'Juli Alvarex', clubId: 'atleti-m', position: 'FWD', rating: 82, rarity: 'silver', number: 19, skinTone: '#eabfa0', hairColor: '#2b1e16', celebration: 'Spider Web', bio: 'Non-stop spider striker hunting mistakes.' },

  // Bronze
  { id: 'b-rico', name: 'Rico Lewiso', clubId: 'man-sky', position: 'DEF', rating: 76, rarity: 'bronze', number: 82, skinTone: '#c9936a', hairColor: '#1a1614', celebration: 'Arms Wide', bio: 'Inverted full-back tucked into central midfield.' },
  { id: 'b-quansah', name: 'Jar Quansaho', clubId: 'mersey', position: 'DEF', rating: 75, rarity: 'bronze', number: 78, skinTone: '#a87249', hairColor: '#151515', celebration: 'Salute', bio: 'Composed young centre-back reading danger early.' },
  { id: 'b-nwaneri', name: 'Ethan Nwanero', clubId: 'north-lon', position: 'MID', rating: 74, rarity: 'bronze', number: 53, skinTone: '#7c4c29', hairColor: '#111111', celebration: 'Knee Slide', bio: 'Fearless teenage creator striking from range.' },
  { id: 'b-guler', name: 'Arda Gulero', clubId: 'madrid-w', position: 'MID', rating: 77, rarity: 'bronze', number: 15, skinTone: '#efc6a4', hairColor: '#2c2019', celebration: 'Chest Tap', bio: 'Dead-ball specialist with a wand of a left boot.' },
  { id: 'b-cubarsi', name: 'Pau Cubarsio', clubId: 'catalonia', position: 'DEF', rating: 77, rarity: 'bronze', number: 2, skinTone: '#f3ceb1', hairColor: '#4c3626', celebration: 'Salute', bio: 'Line-breaking young defender with veteran poise.' },
  { id: 'b-barrios', name: 'Pab Barriox', clubId: 'atleti-m', position: 'MID', rating: 76, rarity: 'bronze', number: 8, skinTone: '#ecc29f', hairColor: '#36261d', celebration: 'Knee Slide', bio: 'Tenacious academy midfielder carrying the ball forward.' },
  { id: 'b-camarda', name: 'Fran Camardo', clubId: 'milan-r', position: 'FWD', rating: 73, rarity: 'bronze', number: 73, skinTone: '#f1c7a6', hairColor: '#2c2019', celebration: 'Arms Wide', bio: 'Prodigy striker hungry for senior goals.' },
  { id: 'b-asllani', name: 'Kris Asllanio', clubId: 'inter-m', position: 'MID', rating: 76, rarity: 'bronze', number: 21, skinTone: '#f0c7a8', hairColor: '#38281e', celebration: 'Salute', bio: 'Deep-lying playmaker spraying crisp passes.' },
  { id: 'b-savona', name: 'Nico Savonao', clubId: 'turin-bw', position: 'DEF', rating: 75, rarity: 'bronze', number: 37, skinTone: '#f3ceb1', hairColor: '#563e2c', celebration: 'Salute', bio: 'Disciplined right-back timing overlaps cleanly.' },
  { id: 'b-tel', name: 'Mathys Telo', clubId: 'bavaria', position: 'FWD', rating: 77, rarity: 'bronze', number: 39, skinTone: '#84522d', hairColor: '#141414', celebration: 'Backflip', bio: 'Impact forward firing shots off either foot.' },
  { id: 'b-zaire', name: 'Warren Zairo', clubId: 'paris-s', position: 'MID', rating: 77, rarity: 'bronze', number: 33, skinTone: '#e8bc96', hairColor: '#2c2019', celebration: 'Arms Wide', bio: 'Powerful young midfielder driving through tackles.' },
  { id: 'b-garnacho', name: 'Ale Garnacho-X', clubId: 'man-red', position: 'FWD', rating: 77, rarity: 'bronze', number: 17, skinTone: '#f2ccb0', hairColor: '#3d2c20', celebration: 'Backflip', bio: 'Acrobatic winger chasing overhead-kick glory.' },
];

export const ALL_CARDS = [DEFAULT_STRIKER, ...LEGEND_STRIKERS, ...CLUB_PLAYER_CARDS];
export const CARD_MAP = Object.fromEntries(ALL_CARDS.map((card) => [card.id, card]));
export const STRIKER_AVATARS = ALL_CARDS.filter((card) => card.isStrikerAvatar);

export const RARITY_COLOR = {
  bronze: '#cd8c52',
  silver: '#c2d1dc',
  gold: '#ffb830',
  legend: '#ff4d6d',
};
