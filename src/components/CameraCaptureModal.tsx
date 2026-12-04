import React, { useState, useEffect, useRef } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { isNativeApp } from '../platform';

interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageDataUrl: string) => void;
  studentName?: string;
  mode?: 'avatar' | 'document';
  title?: string;
  subtitle?: string;
}

const WebCameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  studentName,
  mode = 'avatar',
  title,
  subtitle,
}) => {
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [isMirrored, setIsMirrored] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const isDocument = mode === 'document';

  // Para todas as faixas da câmera atual
  const stopCurrentStream = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  };

  // Inicia a câmera com o dispositivo selecionado
  const startCamera = async (deviceId?: string) => {
    stopCurrentStream();
    setErrorMessage(null);
    setIsInitializing(true);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Seu navegador não suporta captura de câmera via webcam.');
      }

      // Para documentos, solicita a maior resolução possível (até 1920x1080) para garantir nitidez do texto
      const constraints: MediaStreamConstraints = {
        video: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          width: { ideal: isDocument ? 1920 : 1280 },
          height: { ideal: isDocument ? 1080 : 720 },
        },
        audio: false,
      };

      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(newStream);

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        await videoRef.current.play().catch(() => {});
      }

      // Descobre e lista todas as câmeras disponíveis (interna, externa, etc.)
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(videoInputs);

      // Marca o device ativo se ainda não estiver selecionado
      if (!deviceId && videoInputs.length > 0) {
        const activeTrack = newStream.getVideoTracks()[0];
        const activeSettings = activeTrack.getSettings();
        if (activeSettings.deviceId) {
          setSelectedDeviceId(activeSettings.deviceId);
        } else {
          setSelectedDeviceId(videoInputs[0].deviceId);
        }
      }
    } catch (err: unknown) {
      console.error('[CameraCaptureModal]', err);
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível acessar a câmera. Verifique as permissões do navegador.';
      setErrorMessage(msg);
    } finally {
      setIsInitializing(false);
    }
  };

  // Efeito ao abrir o modal
  useEffect(() => {
    if (isOpen) {
      setCapturedPhoto(null);
      // Documentos nunca devem iniciar espelhados por padrão para não inverter o texto
      setIsMirrored(false);
      void startCamera(selectedDeviceId || undefined);
    } else {
      stopCurrentStream();
    }

    return () => {
      stopCurrentStream();
    };
  }, [isOpen]);

  // Efeito ao trocar de câmera no dropdown
  const handleDeviceChange = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    void startCamera(deviceId);
  };

  // Tira a foto do frame atual do vídeo
  const handleSnap = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;

    const width = video.videoWidth || (isDocument ? 1280 : 640);
    const height = video.videoHeight || (isDocument ? 960 : 480);

    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (isMirrored) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, width, height);

    // Documentos usam resolução maior e compressão equilibrada para manter o texto legível
    const quality = isDocument ? 0.88 : 0.85;
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    setCapturedPhoto(dataUrl);
  };

  // Confirmar foto tirada
  const handleConfirm = () => {
    if (capturedPhoto) {
      onCapture(capturedPhoto);
      handleClose();
    }
  };

  // Tirar outra
  const handleRetake = () => {
    setCapturedPhoto(null);
    if (!stream) {
      void startCamera(selectedDeviceId || undefined);
    }
  };

  // Fechar modal e desligar câmera
  const handleClose = () => {
    stopCurrentStream();
    onClose();
  };

  if (!isOpen) return null;

  const modalTitle = title || (isDocument ? 'Fotografar Contrato Físico' : 'Capturar Foto do Aluno');
  const modalSubtitle = subtitle || (isDocument
    ? (studentName ? `Contrato do Aluno: ${studentName}` : 'Posicione a folha do contrato em frente à câmera')
    : (studentName ? `Aluno: ${studentName}` : 'Integração com câmera do notebook ou webcam externa'));

  return (
    <div className="cam-modal-overlay" onClick={handleClose}>
      <div className={`cam-modal-container glass-card ${isDocument ? 'document-mode' : ''}`} onClick={(e) => e.stopPropagation()}>
        {/* Cabeçalho */}
        <div className="cam-modal-header">
          <div>
            <h3>{modalTitle}</h3>
            <p className="cam-subtitle">{modalSubtitle}</p>
          </div>
          <button className="btn-icon" onClick={handleClose} title="Fechar">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Barra de seleção de câmera */}
        <div className="cam-device-selector-bar">
          <div className="cam-select-wrap">
            <label>
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="4"/>
              </svg>
              Câmera:
            </label>
            <select
              className="form-control cam-select"
              value={selectedDeviceId}
              onChange={(e) => handleDeviceChange(e.target.value)}
              disabled={isInitializing || capturedPhoto !== null}
            >
              {videoDevices.length === 0 && <option value="">Câmera padrão detectada</option>}
              {videoDevices.map((dev, idx) => (
                <option key={dev.deviceId || idx} value={dev.deviceId}>
                  {dev.label || `Câmera ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className={`btn-icon ${isMirrored ? 'cam-btn-active' : ''}`}
            onClick={() => setIsMirrored((prev) => !prev)}
            title={isMirrored ? 'Espelhamento ativado' : 'Espelhar câmera'}
            disabled={capturedPhoto !== null}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="17 1 21 5 17 9" />
              <path d="M3 11V9a4 4 0 0 1 4-4h14" />
              <polyline points="7 23 3 19 7 15" />
              <path d="M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
            <span style={{ fontSize: '0.78rem' }}>Espelhar</span>
          </button>
        </div>

        {/* Área do Vídeo / Preview */}
        <div className={`cam-viewport ${isDocument ? 'doc-viewport' : ''}`}>
          {errorMessage ? (
            <div className="cam-error-state">
              <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--accent-danger)" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <p><strong>Acesso à Câmera Negado ou Indisponível</strong></p>
              <p className="cam-error-details">{errorMessage}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => startCamera(selectedDeviceId || undefined)}
              >
                Tentar Novamente
              </button>
            </div>
          ) : capturedPhoto ? (
            <div className="cam-preview-frame">
              <img src={capturedPhoto} alt={isDocument ? "Foto do Contrato Físico" : "Foto do Aluno"} className="cam-captured-img" />
              <div className="cam-preview-badge">
                {isDocument ? '📄 Prévia do Contrato' : '👤 Pré-visualização da Foto'}
              </div>
            </div>
          ) : (
            <div className="cam-live-frame">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`cam-video-element ${isMirrored ? 'mirrored' : ''}`}
              />

              {/* Guia de enquadramento: Documento Retangular ou Rosto Oval */}
              {isDocument ? (
                <div className="cam-doc-guide">
                  <div className="cam-doc-box">
                    <div className="cam-doc-corner top-left"></div>
                    <div className="cam-doc-corner top-right"></div>
                    <div className="cam-doc-corner bottom-left"></div>
                    <div className="cam-doc-corner bottom-right"></div>
                  </div>
                  <span className="cam-guide-tip">
                    📄 Enquadre a folha do contrato dentro da moldura para boa leitura
                  </span>
                </div>
              ) : (
                <div className="cam-face-guide">
                  <div className="cam-guide-oval"></div>
                  <span className="cam-guide-tip">Centralize o rosto do aluno no círculo</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Canvas oculto para snapshot */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {/* Rodapé / Ações */}
        <div className="cam-modal-footer">
          {capturedPhoto ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={handleRetake}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M1 4v6h6" />
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                </svg>
                Tirar Outra Foto
              </button>
              <button type="button" className="btn btn-primary" onClick={handleConfirm}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {isDocument ? 'Confirmar e Anexar Contrato' : 'Usar esta Foto'}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={handleClose}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary btn-snap"
                onClick={handleSnap}
                disabled={!stream || isInitializing || !!errorMessage}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                  <circle cx="12" cy="13" r="4"/>
                </svg>
                {isDocument ? 'Fotografar Contrato Agora' : 'Capturar Foto Agora'}
              </button>
            </>
          )}
        </div>
      </div>

      <style>{`
        .cam-modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.85);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10500;
          padding: 16px;
          animation: camFadeIn 0.2s ease-out;
        }

        @keyframes camFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .cam-modal-container {
          width: 100%;
          max-width: 580px;
          background: #0f121d;
          border: 1px solid rgba(127, 86, 218, 0.35);
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(127, 86, 218, 0.25);
          border-radius: 16px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }

        .cam-modal-container.document-mode {
          max-width: 680px;
          border-color: rgba(34, 197, 94, 0.4);
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(34, 197, 94, 0.2);
        }

        .cam-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          padding: 18px 22px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .cam-modal-header h3 {
          margin: 0;
          font-size: 1.15rem;
          color: #ffffff;
        }

        .cam-subtitle {
          margin: 4px 0 0;
          font-size: 0.82rem;
          color: var(--text-muted, #94a3b8);
        }

        .cam-device-selector-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 10px 22px;
          background: rgba(0, 0, 0, 0.3);
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .cam-select-wrap {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 1;
        }

        .cam-select-wrap label {
          font-size: 0.8rem;
          color: #a5b4fc;
          display: flex;
          align-items: center;
          gap: 5px;
          font-weight: 600;
          white-space: nowrap;
        }

        .cam-select {
          font-size: 0.82rem;
          padding: 6px 10px;
          height: auto;
          background: rgba(255, 255, 255, 0.05);
          border-color: rgba(255, 255, 255, 0.15);
        }

        .cam-btn-active {
          background: rgba(127, 86, 218, 0.25) !important;
          color: #a5b4fc !important;
          border-color: #7f56da !important;
        }

        .cam-viewport {
          position: relative;
          width: 100%;
          height: 360px;
          background: #000000;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }

        .cam-viewport.doc-viewport {
          height: 420px;
        }

        .cam-live-frame, .cam-preview-frame {
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .cam-video-element {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .cam-video-element.mirrored {
          transform: scaleX(-1);
        }

        .cam-captured-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          background: #000000;
        }

        /* Guia Facial */
        .cam-face-guide {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          pointer-events: none;
        }

        .cam-guide-oval {
          width: 190px;
          height: 240px;
          border-radius: 50%;
          border: 2px dashed rgba(0, 255, 135, 0.65);
          box-shadow: 0 0 20px rgba(0, 255, 135, 0.2), inset 0 0 20px rgba(0, 255, 135, 0.1);
        }

        /* Guia de Documento / Contrato */
        .cam-doc-guide {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          pointer-events: none;
        }

        .cam-doc-box {
          position: relative;
          width: 78%;
          height: 80%;
          border: 2px dashed rgba(34, 197, 94, 0.7);
          border-radius: 8px;
          box-shadow: 0 0 25px rgba(34, 197, 94, 0.2), inset 0 0 25px rgba(34, 197, 94, 0.08);
          background: rgba(0, 0, 0, 0.15);
        }

        .cam-doc-corner {
          position: absolute;
          width: 20px;
          height: 20px;
          border-color: #22c55e;
          border-style: solid;
        }

        .cam-doc-corner.top-left {
          top: -2px;
          left: -2px;
          border-width: 4px 0 0 4px;
        }

        .cam-doc-corner.top-right {
          top: -2px;
          right: -2px;
          border-width: 4px 4px 0 0;
        }

        .cam-doc-corner.bottom-left {
          bottom: -2px;
          left: -2px;
          border-width: 0 0 4px 4px;
        }

        .cam-doc-corner.bottom-right {
          bottom: -2px;
          right: -2px;
          border-width: 0 4px 4px 0;
        }

        .cam-guide-tip {
          margin-top: 14px;
          font-size: 0.75rem;
          color: rgba(255, 255, 255, 0.9);
          background: rgba(0, 0, 0, 0.75);
          padding: 6px 14px;
          border-radius: 20px;
          backdrop-filter: blur(4px);
          border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .cam-preview-badge {
          position: absolute;
          top: 12px;
          right: 12px;
          background: rgba(0, 255, 135, 0.25);
          color: #00ff87;
          border: 1px solid rgba(0, 255, 135, 0.4);
          font-size: 0.75rem;
          font-weight: 600;
          padding: 4px 12px;
          border-radius: 20px;
          backdrop-filter: blur(4px);
        }

        .cam-error-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          padding: 24px;
          text-align: center;
          color: #f5f6fc;
        }

        .cam-error-details {
          font-size: 0.8rem;
          color: #94a3b8;
          max-width: 400px;
        }

        .cam-modal-footer {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          gap: 12px;
          padding: 16px 22px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(0, 0, 0, 0.2);
        }

        .btn-snap {
          background: linear-gradient(135deg, #00ff87 0%, #60efff 100%) !important;
          color: #0b0e14 !important;
          font-weight: 700 !important;
          box-shadow: 0 4px 18px rgba(0, 255, 135, 0.35) !important;
        }

        .btn-snap:hover {
          box-shadow: 0 6px 24px rgba(0, 255, 135, 0.5) !important;
          transform: translateY(-1px);
        }

        @media (max-width: 600px) {
          .cam-viewport {
            height: 290px;
          }
          .cam-viewport.doc-viewport {
            height: 330px;
          }
          .cam-guide-oval {
            width: 150px;
            height: 190px;
          }
          .cam-doc-box {
            width: 88%;
            height: 75%;
          }
          .cam-device-selector-bar {
            flex-direction: column;
            align-items: stretch;
          }
        }
      `}</style>
    </div>
  );
};


/** No app nativo usa a câmera do celular; no navegador, a webcam (getUserMedia). */
const NativeCameraCapture: React.FC<CameraCaptureModalProps> = ({ isOpen, onClose, onCapture, mode = 'avatar' }) => {
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const photo = await Camera.getPhoto({
          source: CameraSource.Camera,
          resultType: CameraResultType.DataUrl,
          quality: mode === 'document' ? 88 : 85,
          width: mode === 'document' ? 1920 : 1280,
          correctOrientation: true,
          saveToGallery: false,
        });
        if (!cancelled && photo.dataUrl) onCapture(photo.dataUrl);
      } catch {
        /* usuário cancelou ou negou a permissão */
      } finally {
        if (!cancelled) onClose();
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  return null;
};

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = (props) =>
  isNativeApp() ? <NativeCameraCapture {...props} /> : <WebCameraCaptureModal {...props} />;

export default CameraCaptureModal;
