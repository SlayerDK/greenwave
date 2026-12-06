import { createAuthClient } from "better-auth/react";

// no baseURL, so it uses the origin the page was loaded from
export const authClient = createAuthClient();
