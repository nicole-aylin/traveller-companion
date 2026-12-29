# Running the Traveller Companion as a shared website

This puts the app on the web at an address like `https://<github-username>.github.io/traveller/`. It works in any browser on phone or desktop. Everyone you list can sign in with Google and see and change the same campaign.

- **Firebase** (free) holds the data and handles sign-in.
- **GitHub Pages** (free) hosts the app.

## 1. Create the Firebase project

1. Go to <https://console.firebase.google.com>, sign in with Google, and click **Create a project**. Name it (for example `traveller-campaign`). You can turn Google Analytics off.
   Firebase's menu changes from time to time. If a name below isn't in the left menu, look under its headings (such as **Security** or **Databases & Storage**), or use the console's search box or **All products**.
2. **Sign-in:** in the left menu, open **Authentication → Get started**. Under **Sign-in method**, choose **Google**, switch it on, pick a support email, and click **Save**.
3. **Database:** open **Firestore Database → Create database**. If asked for an edition, choose **Standard**. Pick a location near you and start in **production mode**. If the location list is empty, reload the page, or create the database at <https://console.cloud.google.com/firestore> instead (Native mode, Standard edition).
4. **Access rules:** in Firestore, open the **Rules** tab. Replace everything there with the contents of [`firestore.rules`](firestore.rules). Put the email addresses of the Google accounts that should have access in the list, in lower case, then click **Publish**. They don't have to be Gmail addresses: any email can be made a Google account (**Use my current email address instead** on Google's sign-up page), and several people can share one account.
5. **App settings:** click the gear icon next to **Project Overview** → **Project settings** (or open `https://console.firebase.google.com/project/<project-id>/settings/general`). Under **Your apps**, click the web icon `</>`, give the app a name, and click **Register app** (no Firebase Hosting needed). Ignore the npm instructions: choose **Use a `<script>` tag** and copy only the values in the `firebaseConfig` block into [`js/firebase-config.js`](js/firebase-config.js). To see the block again later: Project settings → Your apps → your web app → **Config**.
6. **Allow the website address:** in **Authentication → Settings → Authorized domains**, click **Add domain** and add `<github-username>.github.io`.

The Firebase settings in `firebase-config.js` aren't passwords: they only say which project to use. The access list in the rules is what keeps others out.

## 2. Put the app on GitHub Pages

1. Create a free account at <https://github.com> if you don't have one.
2. Click **+ → New repository**. Name it `traveller`, make it **Public** (Pages is free for public repositories), and don't add a README.
3. Push this folder to it. In PowerShell, from this `app` folder:

   ```
   git remote add origin https://github.com/<github-username>/traveller.git
   git push -u origin main
   ```

4. In the repository, open **Settings → Pages**. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose **main** and **/ (root)**, and click **Save**. After a minute or two the address appears at the top of that page.
5. To let someone else change the code, open **Settings → Collaborators → Add people** and add their GitHub account.

Every push to `main` updates the website within a minute or two.

**Fresh files after each push.** Browsers keep the site's files for up to 10 minutes, and could mix a new file with an old one. To stop that, each commit writes `version.json` (a version stamp and the list of scripts), and `index.html` reads it past the cache and loads every script and the stylesheet under that version. The stamp comes from a git hook, which has to be turned on once in each copy of the repository. In PowerShell, from this `app` folder:

```
git config core.hooksPath tools/hooks
```

On a Mac or Linux, also run `chmod +x tools/hooks/pre-commit`. Without the hook the site still works, but `version.json` stops changing, so browsers can show old files for up to 10 minutes after a push. With no `version.json` at all, the files load by their plain names.

## 3. Bring over the existing campaign

The old copy's data is in the Claude artifact's own database. Only its owner can read that.

- **Owner's Claude, in Claude Code:** ask it to read every collection of the artifact's database (`chars`, `ships`, `systems`, `drafts`, `markets`, `meta`, `creatures`, `business`, `names`, `routes`, `combats`, `vehicles`) with `db_list`, and save a backup file in this shape:

  ```json
  { "app": "traveller-companion", "version": 1, "collections": { "chars": [ … ], "ships": [ … ], … } }
  ```

  Each record goes in as stored, including its `id`.
- Then open the new website, sign in, and go to **Settings (gear) → Saved data → Restore from backup…** and pick the file.

**Settings → Saved data → Download backup** saves a copy of the whole campaign at any time.

## Checking it works

- After you sign in, the indicator at the top right says **Synced** on a wide screen. On a phone, the gear's **Saved data** section says "Saved to the shared campaign database".
- A Google account that isn't on the list sees a message saying it doesn't have access.

## If Google sign-in says "The requested action is invalid"

The sign-in popup runs on `<project-id>.firebaseapp.com`. If the API key has website restrictions, that address has to be on the list too, or the popup can't read the project's settings. In the Google Cloud console, open **APIs & Services → Credentials**, click the browser key (the one whose value is `apiKey` in `js/firebase-config.js`), and under **Website restrictions** make sure both of these are there:

- `https://<github-username>.github.io/*`
- `https://<project-id>.firebaseapp.com/*`

Click **Save**. The change can take a few minutes to apply.
