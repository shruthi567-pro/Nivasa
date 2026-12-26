import { Project, UserProfile } from '../types';
import {
  generateArchitecturalFloorPlan,
  generateSingleUpperFloorRooms
} from './blueprintGenerator';
import { APP_IMAGES, resolveProjectImage } from '../assets/projectImages';

const STORAGE_KEY_PROJECTS = 'vastu_planner_projects_v6';
const LEGACY_STORAGE_KEY_PROJECTS = 'vastu_planner_projects_v5';
const STORAGE_KEY_ACTIVE_ID = 'vastu_planner_active_id_v5';
const STORAGE_KEY_USER = 'vastu_planner_user_v4';
const STORAGE_KEY_ACCOUNTS = 'vastu_planner_accounts_v2';
const STORAGE_KEY_REMEMBER = 'vastu_planner_remember_v2';

export const DEFAULT_USER: UserProfile = {
  id: 'usr-arch-1',
  name: 'Sahana.C.J',
  email: 'sahanacj08@gmail.com',
  role: 'Architect',
  preferredUnit: 'ft',
  currency: 'INR'
};

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserProfile['role'];
  createdAt: string;
}

function getStoredAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACCOUNTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('Could not read stored accounts', err);
  }
  return [
    {
      id: 'usr-arch-1',
      name: 'Sahana.C.J',
      email: 'sahanacj08@gmail.com',
      password: 'password123',
      role: 'Architect',
      createdAt: new Date().toISOString()
    },
    {
      id: 'usr-arch-2',
      name: 'Shruthi.M',
      email: 'sahanacj990@gmail.com',
      password: 'password123',
      role: 'Architect',
      createdAt: new Date().toISOString()
    }
  ];
}

function saveStoredAccounts(accounts: StoredAccount[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(accounts));
  } catch (err) {
    console.warn('Could not persist accounts', err);
  }
}

export function registerUserAccount(
  fullName: string,
  email: string,
  password: string
): { ok: boolean; user?: UserProfile; error?: string } {
  const cleanName = fullName.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName || cleanName.length < 2) {
    return { ok: false, error: 'Please enter your full name (at least 2 characters).' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!password || password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters long.' };
  }

  const accounts = getStoredAccounts();
  if (accounts.some((acc) => acc.email.toLowerCase() === cleanEmail)) {
    return { ok: false, error: 'An account with this email already exists. Please sign in instead.' };
  }

  const newAccount: StoredAccount = {
    id: `usr-${Date.now()}`,
    name: cleanName,
    email: cleanEmail,
    password,
    role: 'Architect',
    createdAt: new Date().toISOString()
  };

  accounts.push(newAccount);
  saveStoredAccounts(accounts);

  const profile: UserProfile = {
    id: newAccount.id,
    name: newAccount.name,
    email: newAccount.email,
    role: newAccount.role,
    preferredUnit: 'ft',
    currency: 'INR'
  };

  saveUserProfile(profile);
  return { ok: true, user: profile };
}

export function authenticateUser(
  email: string,
  password: string,
  rememberMe: boolean
): { ok: boolean; user?: UserProfile; error?: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!password) {
    return { ok: false, error: 'Please enter your password.' };
  }

  const accounts = getStoredAccounts();
  const matched = accounts.find((acc) => acc.email.toLowerCase() === cleanEmail);

  if (!matched) {
    return {
      ok: false,
      error: 'No account found for this email. Click "Create Account" below to register.'
    };
  }

  if (matched.password !== password) {
    return {
      ok: false,
      error: 'Incorrect password. Please try again or use "Forgot Password?" to reset it.'
    };
  }

  if (rememberMe) {
    localStorage.setItem(
      STORAGE_KEY_REMEMBER,
      JSON.stringify({ email: cleanEmail, rememberMe: true })
    );
  } else {
    localStorage.removeItem(STORAGE_KEY_REMEMBER);
  }

  const profile: UserProfile = {
    id: matched.id,
    name: matched.name,
    email: matched.email,
    role: matched.role,
    preferredUnit: 'ft',
    currency: 'INR'
  };
  saveUserProfile(profile);
  return { ok: true, user: profile };
}

export function resetUserPassword(
  email: string,
  newPassword: string
): { ok: boolean; message: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { ok: false, message: 'Please enter a valid registered email address.' };
  }
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, message: 'New password must be at least 6 characters long.' };
  }

  const accounts = getStoredAccounts();
  const idx = accounts.findIndex((acc) => acc.email.toLowerCase() === cleanEmail);
  if (idx === -1) {
    return { ok: false, message: 'No registered account was found with that email address.' };
  }

  accounts[idx] = { ...accounts[idx], password: newPassword };
  saveStoredAccounts(accounts);
  return { ok: true, message: 'Password updated! You can now sign in with your new password.' };
}

export function getRememberedCredentials(): { email: string; rememberMe: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_REMEMBER);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.email === 'string') {
        return { email: parsed.email, rememberMe: Boolean(parsed.rememberMe) };
      }
    }
  } catch {
    // ignore
  }
  return { email: 'sahanacj08@gmail.com', rememberMe: true };
}

function createInitialSampleProjects(): Project[] {
  // 1. 30x40 West Facing (3 Floors | 5 BHK | 3 Baths - matches Archimate AI screenshot)
  const p1 = generateArchitecturalFloorPlan({
    title: '30x40 West Facing',
    clientName: 'Sahana.C.J & Shruthi.M',
    plot: {
      width: 30,
      length: 40,
      unit: 'ft',
      facing: 'W',
      setbacks: { front: 5, rear: 3, left: 3, right: 4 },
      shape: 'rectangular',
      roadWidth: 30,
      waterStorageDirection: 'NE'
    },
    bhkType: 'Duplex',
    houseLayoutType: 'duplex',
    floorPlanStyle: 'ModernTraditional',
    floorsCount: 3,
    includePooja: true,
    includeBalcony: true,
    includeCarPorch: true,
    includeDining: true,
    includeStudy: true,
    firstFloorBedrooms: 2,
    firstFloorWashrooms: 2,
    vastuMode: 'strict'
  });
  p1.id = 'proj-30x40-west';
  p1.thumbnailUrl = APP_IMAGES.duplexContemporary;
  p1.notes = '3 Floors | 5 BHK | 3 Baths';

  // 2. 30x40 North Facing (2 Floors | 2 BHK | 3 Baths - matches Archimate AI screenshot)
  const p2 = generateArchitecturalFloorPlan({
    title: '30x40 North Facing',
    clientName: 'Sahana.C.J & Shruthi.M',
    plot: {
      width: 30,
      length: 40,
      unit: 'ft',
      facing: 'N',
      setbacks: { front: 5, rear: 3, left: 3, right: 4 },
      shape: 'rectangular',
      roadWidth: 30,
      waterStorageDirection: 'NE'
    },
    bhkType: '2BHK',
    houseLayoutType: 'duplex',
    floorPlanStyle: 'Modern',
    floorsCount: 2,
    includePooja: true,
    includeBalcony: true,
    includeCarPorch: true,
    includeDining: true,
    includeStudy: false,
    firstFloorBedrooms: 1,
    firstFloorWashrooms: 1,
    vastuMode: 'strict'
  });
  p2.id = 'proj-30x40-north';
  p2.thumbnailUrl = APP_IMAGES.villaModern;
  p2.notes = '2 Floors | 2 BHK | 3 Baths';

  // 3. 40x60 East Facing (2 Floors | 3 BHK | 4 Baths - matches Archimate AI screenshot)
  const p3 = generateArchitecturalFloorPlan({
    title: '40x60 East Facing',
    clientName: 'Sahana.C.J & Shruthi.M',
    plot: {
      width: 40,
      length: 60,
      unit: 'ft',
      facing: 'E',
      setbacks: { front: 6, rear: 4, left: 5, right: 3 },
      shape: 'rectangular',
      roadWidth: 40,
      waterStorageDirection: 'NE'
    },
    bhkType: '3BHK',
    houseLayoutType: 'standard',
    floorPlanStyle: 'Luxury',
    floorsCount: 2,
    includePooja: true,
    includeBalcony: true,
    includeCarPorch: true,
    includeDining: true,
    includeStudy: true,
    firstFloorBedrooms: 2,
    firstFloorWashrooms: 2,
    vastuMode: 'strict'
  });
  p3.id = 'proj-40x60-east';
  p3.thumbnailUrl = APP_IMAGES.modernHousePlan;
  p3.notes = '2 Floors | 3 BHK | 4 Baths';

  // 4. Site Plan Example (1 Floor | 3 BHK | 3 Baths - matches Archimate AI screenshot)
  const p4 = generateArchitecturalFloorPlan({
    title: 'Site Plan Example',
    clientName: 'Sahana.C.J & Shruthi.M',
    plot: {
      width: 35,
      length: 50,
      unit: 'ft',
      facing: 'NE',
      setbacks: { front: 5, rear: 3, left: 3, right: 4 },
      shape: 'rectangular',
      roadWidth: 30,
      waterStorageDirection: 'NE'
    },
    bhkType: '3BHK',
    floorPlanStyle: 'Minimal',
    floorsCount: 1,
    includePooja: true,
    includeBalcony: true,
    includeCarPorch: true,
    includeDining: true,
    includeStudy: false,
    vastuMode: 'strict'
  });
  p4.id = 'proj-site-example';
  p4.thumbnailUrl = APP_IMAGES.urbanCompact;
  p4.notes = '1 Floor | 3 BHK | 3 Baths';

  return [p1, p2, p3, p4];
}

export function loadAllProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized = parsed.map((p: Project) => {
          const upgradedFloors = p.floors.map((fl) => {
            if (fl.floorNumber >= 1 && (!fl.rooms || fl.rooms.length < 5)) {
              return generateSingleUpperFloorRooms(fl.floorNumber, {
                plot: p.plot,
                vastuMode: p.vastuMode || 'strict',
                staircasePosition: 'SW',
                houseLayoutType: p.houseLayoutType || 'duplex',
                floorPlanStyle: p.advancedOptions?.floorPlanStyle || 'Modern',
                firstFloorBedrooms: 2,
                firstFloorWashrooms: 2,
                includeFamilyLounge: true,
                includeStudy: true,
                includeBalcony: true
              });
            }
            return fl;
          });

          const fixedClient =
            !p.clientName || p.clientName.includes('Shruthi.M & Sahana.C.J')
              ? 'Sahana.C.J & Shruthi.M'
              : p.clientName;

          return {
            ...p,
            clientName: fixedClient,
            floors: upgradedFloors,
            thumbnailUrl: resolveProjectImage(p.thumbnailUrl),
            vastuMode: p.vastuMode || 'strict'
          };
        });
        saveAllProjects(sanitized);
        return sanitized;
      }
    }
  } catch (err) {
    console.warn('Error reading projects from storage, creating initial samples', err);
  }

  const initial = createInitialSampleProjects();
  try {
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY_PROJECTS);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      if (Array.isArray(legacyParsed)) {
        const sampleIds = new Set(initial.map((s) => s.id));
        const customUserProjects = legacyParsed.filter(
          (lp: Project) => lp && lp.id && !sampleIds.has(lp.id)
        );
        if (customUserProjects.length > 0) {
          const merged = [...customUserProjects, ...initial];
          saveAllProjects(merged);
          return merged;
        }
      }
    }
  } catch {
    // ignore legacy migration parse errors
  }

  saveAllProjects(initial);
  return initial;
}

export function saveAllProjects(projects: Project[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects));
  } catch (err) {
    console.error('Failed to save projects to storage', err);
  }
}

export function getActiveProjectId(): string {
  const stored = localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
  if (stored) return stored;
  const all = loadAllProjects();
  return all[0]?.id || 'proj-30x40-north';
}

export function setActiveProjectId(id: string): void {
  localStorage.setItem(STORAGE_KEY_ACTIVE_ID, id);
}

export function saveCurrentProject(project: Project): void {
  const all = loadAllProjects();
  const idx = all.findIndex((p) => p.id === project.id);
  const updatedProject = {
    ...project,
    updatedAt: new Date().toISOString()
  };

  if (idx >= 0) {
    all[idx] = updatedProject;
  } else {
    all.unshift(updatedProject);
  }

  saveAllProjects(all);
}

export function deleteProject(id: string): Project[] {
  const all = loadAllProjects().filter((p) => p.id !== id);
  saveAllProjects(all);
  return all;
}

export function getUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.name && parsed.name.toLowerCase().includes('sindhu')) {
        parsed.name = 'Sahana.C.J';
        saveUserProfile(parsed);
      }
      return parsed;
    }
  } catch (err) {
    console.warn('Failed to load user profile', err);
  }
  return DEFAULT_USER;
}

export function saveUserProfile(user: UserProfile): void {
  localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
}
