import { wait } from './utils.js';

export function attachPlayer(video, src, onError) {
  let hls;
  const cleanup = () => {
    if (hls) { hls.destroy(); hls = null; }
  };

  const load = async () => {
    cleanup();
    video.controls = true;
    video.setAttribute('playsinline', 'true');
    try {
      if (window.Hls?.isSupported() && src.includes('.m3u8')) {
        hls = new window.Hls({ lowLatencyMode: true, maxMaxBufferLength: 90 });
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(window.Hls.Events.ERROR, async (_evt, data) => {
          if (data?.fatal) {
            await wait(500);
            try { hls.recoverMediaError(); } catch { onError?.('Falha de transmissão, tentando novamente...'); }
          }
        });
      } else {
        video.src = src;
      }
      await video.play().catch(() => {});
    } catch {
      onError?.('Não foi possível iniciar o player.');
    }
  };

  load();

  return {
    cleanup,
    retry: () => load(),
    pip: async () => {
      if (document.pictureInPictureEnabled && !video.disablePictureInPicture) {
        await video.requestPictureInPicture();
      }
    },
  };
}
