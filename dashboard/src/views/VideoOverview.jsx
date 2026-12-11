import { useI18n } from '../lib/i18n.jsx';
import { VIDEO_URL } from '../lib/video.js';
import { Header, State } from '../components/ui.jsx';

export default function VideoOverview() {
  const { t } = useI18n();
  return (
    <>
      <Header level={1} title={t('videoTitle')} desc={t('videoSub')} />
      {VIDEO_URL ? (
        <figure className="video-frame m-0">
          <video src={VIDEO_URL} controls preload="metadata" playsInline aria-label={t('videoTitle')} />
          <figcaption className="px-4 py-3 text-meta text-muted">{t('videoNote')}</figcaption>
        </figure>
      ) : (
        <State kind="empty">{t('videoMissing')}</State>
      )}
    </>
  );
}
