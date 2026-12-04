import React from 'react';
import { Platform } from 'react-native';

/**
 * On web, groups sign-in / sign-up fields in a real <form> so browsers and password managers
 * recognise them (Chrome warns "Password field is not contained in a form" otherwise).
 * `display: contents` keeps the existing flex layout unchanged. Submitting is still done by the
 * screen's own button / onSubmitEditing; the form's native submit is always cancelled.
 * On iOS and Android it renders its children as-is.
 */
export const WebForm: React.FC<{ children: React.ReactNode; testID?: string }> = ({ children, testID }) => {
  if (Platform.OS !== 'web') return <>{children}</>;
  return React.createElement(
    'form',
    {
      style: { display: 'contents' },
      noValidate: true,
      'data-testid': testID,
      onSubmit: (event: { preventDefault: () => void }) => event.preventDefault(),
    },
    children
  );
};
