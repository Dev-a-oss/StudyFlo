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
}
```

Without rule 2, flashcards still work, but only on the device where they were made.
The Flashcards page says so when it can't sync.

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
`focusGoal`, `hideOnline`, `hideFromDirectory`, `taskLog`, `cardLog`, `examPlans`, `bio`, `photoURL`, `prefs`.
