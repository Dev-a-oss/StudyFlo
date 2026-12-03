# Firestore rules StudyFlow needs

The repo's `firestore.rules` is empty, so your live rules are only in the Firebase
console (Firestore → Rules). Add these pieces to what you already have.

## 1. Lock the Premium fields (needed for the Stripe webhook)

Users can edit their own profile, but not the fields the webhook writes.

```
match /users/{uid} {
  function premiumFields() {
    return ['isPremium', 'subscriptionEnd', 'subscriptionTier', 'premiumActivatedAt',
            'premiumSource', 'autoRenew', 'stripeCustomerId', 'stripeSubscriptionId'];
  }
  allow create: if request.auth.uid == uid
    && !request.resource.data.keys().hasAny(premiumFields());
  allow update: if request.auth.uid == uid
    && !request.resource.data.diff(resource.data).affectedKeys().hasAny(premiumFields());
  // keep your existing read / delete rules for users

  // 2. Flashcard decks: private to their owner
  match /decks/{deckId} {
    allow read, write: if request.auth.uid == uid;
  }

  // 3. Notes: private to their owner
  match /notes/{noteId} {
    allow read, write: if request.auth.uid == uid;
  }
}
```

Without rule 2, flashcards still work, but only on the device where they were made.
The Flashcards page says so when it can't sync.
The same goes for rule 3 and Notes.

## 3. Study rooms

Any signed-in student can see rooms, join them and run the shared timer. Only the person
who made a room can close it.

```
match /rooms/{roomId} {
  allow read: if request.auth != null;
  allow create: if request.auth != null && request.resource.data.createdBy == request.auth.uid;
  allow update: if request.auth != null && request.resource.data.createdBy == resource.data.createdBy;
  allow delete: if request.auth != null && resource.data.createdBy == request.auth.uid;
}
```

Also allow these fields on a user's own document if your rules list fields:
`focusGoal`, `hideOnline`, `hideFromDirectory`, `taskLog`, `cardLog`, `examPlans`, `calendar`, `streakFreeze`, `frame`, `bio`, `photoURL`, `prefs`.
(`calendar` holds the study sessions people add on the Calendar page.)
(`streakFreeze` holds streak freezes, `frame` the profile frame people unlock with streak rewards.)

## 4. Feed posts with songs and videos

Posts made on the web can now include two extra fields: `music` (the song's title, artist,
artwork, 30-second preview link, Apple Music link and the start second) and `videos` (one
Cloudinary video link). If your rules for the posts collection list the allowed fields,
add these two. For a video, the normal photo field holds its cover image, so the Android
app still shows a picture.

Videos upload through the same Cloudinary preset as photos. Check in Cloudinary
(Settings → Upload → your unsigned preset) that it allows video, and raise its size limit
if needed (the site allows up to 100 MB and 90 seconds).

