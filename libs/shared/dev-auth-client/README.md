# @dev-auth/client

Framework-independent browser session client for DevAuth consumers.

> The first version on npm is released by hand. While `npm view @dev-auth/client`
> answers 404, the install command below does not work yet; inside this
> repository the packages are used through path aliases.

It talks only to the consuming application's same-origin session API
(`/api/auth/session`, `/login`, `/logout`, `/user` by default). It does not
perform OAuth/OIDC token exchange and has no UI dependency.

Install it directly (`pnpm add @dev-auth/client`) for headless browser state, or let `@dev-auth/angular` and
`@dev-auth/elements` share one `AuthController` instance.
