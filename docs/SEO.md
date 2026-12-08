# FLOQ search visibility checklist

## Already implemented

- Public Arabic homepage with stage descriptions and frequently asked questions.
- Arabic page title, description, canonical URL, keywords, Open Graph, and Twitter metadata.
- Schema.org `EducationalOrganization` and `WebSite` structured data on the homepage.
- `sitemap.xml` includes only the public homepage.
- Private account and admin routes have `noindex` metadata and are not listed in the sitemap.
- `robots.txt` publishes the sitemap location.

## Google Search Console

Search Console ownership has not been verified because it requires an owner-controlled Google account and verification token.

1. Open Google Search Console: https://search.google.com/search-console/
2. Add a URL-prefix property: `https://tmshlpy-ai.github.io/floq/`.
3. Choose HTML tag verification and copy the verification token, or choose HTML file verification and download the file.
4. Provide the token or verification file to the maintainer so it can be added to the public site without exposing account credentials.
5. After verification, submit this sitemap: `https://tmshlpy-ai.github.io/floq/sitemap.xml`.
6. Use URL Inspection to request indexing of the homepage. Indexing is controlled by Google and is not guaranteed or immediate.

Do not add the student, teacher, admin, or password-reset pages to the sitemap. Do not put passwords, recovery links, or user information in public pages.