import { createAuthController, type AuthUser } from '@dev-auth/client';
import {
  defineDevAuthElements,
  provideDevAuthElements,
} from '@dev-auth/elements';

const auth = createAuthController({ basePath: '/api/auth' });
provideDevAuthElements(auth);
defineDevAuthElements();

export const nameOf = (user: AuthUser): string => user.name;
