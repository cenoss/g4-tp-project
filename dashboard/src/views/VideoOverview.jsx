import { useI18n } from '../lib/i18n.jsx';
import { VIDEO_URL } from '../lib/video.js';

export default function VideoOverview() {
  const { t } = useI18n();
  return (
    <>
      <div className="page-head">
        <h1>{t('videoTitle')}</h1>
        <p>{t('videoSub')}</p>
      </div>
      {VIDEO_URL ? (
        <div className="card video-card">
          <video src={VIDEO_URL} controls preload="metadata" playsInline aria-label={t('videoTitle')} />
          <p className="video-caption">{t('videoNote')}</p>
        </div>
      ) : (
        <div className="state">{t('videoMissing')}</div>
      )}
    </>
  );
}
