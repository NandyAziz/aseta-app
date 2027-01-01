import { getAppTarget } from '@/lib/platform';
import WebLanding from '@/components/web/web-landing';
import MobileEntry from '@/components/mobile/mobile-entry';

/** Entry route: the static export target decides between browser landing and the Android app entry. */
export default function Page() {
  if (getAppTarget() === 'native') {
    return <MobileEntry />;
  }

  return <WebLanding />;
}
