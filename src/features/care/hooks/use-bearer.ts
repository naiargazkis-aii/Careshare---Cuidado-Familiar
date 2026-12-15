import { useEffect, useState } from 'react';

import { getBearerToken } from '@/utils/api';

/** The signed-in bearer, for images the app's server only serves to the family. */
export function useBearer(): string | null {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    getBearerToken()
      .then(setToken)
      .catch(() => undefined);
  }, []);
  return token;
}
