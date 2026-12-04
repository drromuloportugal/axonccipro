import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Patient } from "@/data/patients";
import type { EngineIntent } from "@/lib/clinicalEngine";
import { discussCase } from "@/lib/daath/discussion";
import {
  getAxonRealtimeAvailability,
  openAxonRealtimeCall,
} from "@/lib/daath/realtimeVoice.functions";
import { buildVoiceContext } from "@/lib/daath/voiceContext";
import { speakNetoVoice, transcribeVoice } from "@/lib/live/voice.functions";

type Mode = "idle" | "connecting" | "live" | "recording" | "processing";

async function base64Audio(blob: Blob): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não consegui ler o áudio."));
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.readAsDataURL(blob);
  });
}

function mimeForRecorder() {
  return ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find(
    (mime) => MediaRecorder.isTypeSupported(mime),
  );
}

export function AxonPatientVoice({ patient }: { patient: Patient }) {
  const getAvailability = useServerFn(getAxonRealtimeAvailability);
  const connect = useServerFn(openAxonRealtimeCall);
  const transcribe = useServerFn(transcribeVoice);
  const speak = useServerFn(speakNetoVoice);
  const [visible, setVisible] = useState(false);
  const [enabled, setEnabled] = useState<boolean>();
  const [consent, setConsent] = useState(false);
  const [mode, setMode] = useState<Mode>("idle");
  const [notice, setNotice] = useState("");
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  const peer = useRef<RTCPeerConnection | undefined>(undefined);
  const microphone = useRef<MediaStream | undefined>(undefined);
  const recorder = useRef<MediaRecorder | undefined>(undefined);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const generation = useRef(0);
  const focus = useRef<EngineIntent | undefined>(undefined);
  const busy = useRef(false);
  const caseData = useMemo(() => {
    try {
      return buildVoiceContext(patient);
    } catch {
      return undefined;
    }
  }, [patient]);

  function release() {
    generation.current += 1;
    busy.current = false;
    clearTimeout(timeout.current);
    if (recorder.current) {
      recorder.current.ondataavailable = null;
      recorder.current.onstop = null;
      recorder.current.onerror = null;
      if (recorder.current.state !== "inactive") recorder.current.stop();
      recorder.current = undefined;
    }
    if (peer.current) {
      peer.current.onconnectionstatechange = null;
      peer.current.ontrack = null;
      peer.current.getReceivers().forEach(({ track }) => track?.stop());
      peer.current.close();
      peer.current = undefined;
    }
    microphone.current?.getTracks().forEach((track) => track.stop());
    microphone.current = undefined;
    if (audio.current) {
      audio.current.pause();
      audio.current.srcObject = null;
      audio.current.removeAttribute("src");
    }
  }

  function stop(message = "") {
    release();
    setMode("idle");
    setNotice(message);
  }

  useEffect(() => {
    const pageHide = () => stop();
    window.addEventListener("pagehide", pageHide);
    return () => {
      window.removeEventListener("pagehide", pageHide);
      release();
    };
  }, []);

  async function show() {
    setVisible(true);
    try {
      const result = await getAvailability();
      setEnabled(result.enabled);
    } catch {
      setEnabled(false);
    }
  }

  async function getMicrophone(attempt: number) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "O navegador não liberou o microfone. Use uma página HTTPS e revise as permissões.",
      );
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } });
    } catch {
      throw new Error("Não foi possível acessar o microfone. Revise a permissão do navegador.");
    }
    if (generation.current !== attempt) {
      stream.getTracks().forEach((track) => track.stop());
      return undefined;
    }
    microphone.current = stream;
    return stream;
  }

  async function live() {
    if (!consent || !caseData || !enabled || busy.current) return;
    release();
    busy.current = true;
    const attempt = generation.current;
    setMode("connecting");
    setNotice("");
    setReply("");
    setQuestion("");
    timeout.current = setTimeout(
      () => stop("A ligação demorou para abrir. Tente a voz por turnos."),
      20_000,
    );
    try {
      if (!window.RTCPeerConnection) throw new Error("Este navegador não suporta voz contínua.");
      const stream = await getMicrophone(attempt);
      if (!stream) return;
      const connection = new RTCPeerConnection();
      peer.current = connection;
      const track = stream.getAudioTracks()[0];
      if (!track) throw new Error("O navegador não retornou uma entrada de áudio.");
      connection.addTrack(track, stream);
      // Data channel keeps room for session events without exposing any clinical write tools.
      connection.createDataChannel("oai-events");
      connection.ontrack = (event) => {
        if (generation.current !== attempt || !audio.current) return;
        audio.current.srcObject = event.streams[0] ?? new MediaStream([event.track]);
        void audio.current.play().catch(() => setNotice("Toque em Ouvir para permitir o áudio."));
      };
      connection.onconnectionstatechange = () => {
        if (generation.current !== attempt) return;
        if (connection.connectionState === "connected") {
          clearTimeout(timeout.current);
          setMode("live");
          timeout.current = setTimeout(() => stop("Sessão encerrada após 6 minutos."), 360_000);
        }
        if (connection.connectionState === "failed" || connection.connectionState === "closed") {
          stop("A conexão foi encerrada. Você pode tentar de novo ou usar voz por turnos.");
        }
      };
      const offer = await connection.createOffer();
      if (generation.current !== attempt) return;
      await connection.setLocalDescription(offer);
      const result = await connect({
        data: {
          confirmedSimulation: true,
          caseData,
          offer: connection.localDescription?.sdp ?? offer.sdp ?? "",
        },
      });
      if (generation.current !== attempt) return;
      if (result.status !== "ok") {
        if (result.status === "not-configured") setEnabled(false);
        stop(
          result.status === "rate-limited"
            ? "Limite de novas sessões atingido. Use voz por turnos."
            : "A voz contínua não ficou disponível. Você pode usar voz por turnos.",
        );
        return;
      }
      await connection.setRemoteDescription({ type: "answer", sdp: result.answer });
    } catch (err) {
      if (generation.current === attempt)
        stop(err instanceof Error ? err.message : "Falha ao conectar a voz.");
    }
  }

  async function recordTurn() {
    if (!consent || busy.current) return;
    release();
    busy.current = true;
    const attempt = generation.current;
    setNotice("");
    setQuestion("");
    setReply("");
    setMode("connecting");
    try {
      if (typeof MediaRecorder === "undefined")
        throw new Error("Este navegador não oferece gravação de voz.");
      const stream = await getMicrophone(attempt);
      if (!stream) return;
      const mime = mimeForRecorder();
      const recording = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recorder.current = recording;
      const parts: BlobPart[] = [];
      recording.ondataavailable = (event) => {
        if (event.data.size) parts.push(event.data);
      };
      recording.onerror = () => {
        if (generation.current === attempt) stop("Não foi possível gravar a pergunta.");
      };
      recording.onstop = async () => {
        if (generation.current !== attempt) return;
        clearTimeout(timeout.current);
        stream.getTracks().forEach((track) => track.stop());
        microphone.current = undefined;
        recorder.current = undefined;
        const blob = new Blob(parts, { type: recording.mimeType || mime || "audio/webm" });
        if (blob.size < 2048) {
          stop("A fala ficou muito curta. Grave novamente.");
          return;
        }
        setMode("processing");
        try {
          const encoded = await base64Audio(blob);
          if (generation.current !== attempt) return;
          const result = await transcribe({ data: { audioBase64: encoded, mimeType: blob.type } });
          if (generation.current !== attempt) return;
          const text = result.text.trim().slice(0, 500);
          if (!text) {
            stop("Não consegui reconhecer a fala.");
            return;
          }
          setQuestion(text);
          const { result: answer, intent } = discussCase(patient, text, focus.current);
          focus.current = intent ?? focus.current;
          const response = [
            answer.title,
            ...answer.sections.flatMap((section) => [
              section.title + ".",
              ...section.items.slice(0, 2),
            ]),
          ]
            .join(" ")
            .slice(0, 950);
          setReply(response);
          const spoken = await speak({ data: { text: response } });
          if (generation.current !== attempt) return;
          if (spoken.audioBase64 && audio.current) {
            audio.current.src = "data:" + spoken.mimeType + ";base64," + spoken.audioBase64;
            await audio.current
              .play()
              .catch(() => setNotice("Toque em Ouvir para reproduzir a resposta."));
          }
          busy.current = false;
          setMode("idle");
        } catch {
          if (generation.current === attempt) {
            busy.current = false;
            setMode("idle");
            setNotice("O serviço de voz não respondeu. Você pode continuar pelo texto.");
          }
        }
      };
      recording.start();
      setMode("recording");
      timeout.current = setTimeout(() => {
        if (recording.state === "recording") recording.stop();
      }, 30_000);
    } catch (err) {
      if (generation.current === attempt)
        stop(err instanceof Error ? err.message : "Falha na gravação.");
    }
  }

  function close() {
    stop();
    setConsent(false);
    setVisible(false);
    setQuestion("");
    setReply("");
    focus.current = undefined;
  }

  return (
    <section
      aria-label="Voz do Axon"
      className="space-y-2 rounded-lg border bg-white p-3 text-slate-900"
    >
      {!visible ? (
        <Button type="button" size="sm" variant="outline" onClick={() => void show()}>
          <Mic className="size-4" aria-hidden="true" /> Conversar por voz
        </Button>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold">Conversa por voz · simulação</h4>
            <Button type="button" size="sm" variant="ghost" onClick={close}>
              Fechar voz
            </Button>
          </div>
          <p className="text-xs text-slate-600">
            Somente leitura. Trocar de leito ou fechar o quadro encerra o microfone e descarta a
            conversa.
          </p>
          <label className="flex gap-2 text-xs">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                if (!e.target.checked) stop();
              }}
            />
            Confirmo que o caso é fictício. Autorizo enviar minha fala à OpenAI na voz contínua, ou
            ao Gemini na voz por turnos. Não direi nomes nem dados reais.
          </label>
          {enabled === false && (
            <p className="text-xs">
              A voz contínua ainda precisa ser habilitada no servidor. Use voz por turnos.
            </p>
          )}
          {enabled && caseData && (
            <details className="rounded border p-2 text-xs">
              <summary>Dados de simulação enviados à OpenAI na voz contínua</summary>
              <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap">
                {JSON.stringify(caseData, null, 2)}
              </pre>
            </details>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {enabled && (
              <Button
                type="button"
                size="sm"
                disabled={!consent || mode !== "idle" || !caseData}
                onClick={() => void live()}
              >
                Iniciar voz contínua
              </Button>
            )}
            {mode === "recording" ? (
              <Button type="button" size="sm" onClick={() => recorder.current?.stop()}>
                <Square className="size-4" aria-hidden="true" /> Enviar fala
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!consent || mode !== "idle"}
                onClick={() => void recordTurn()}
              >
                Gravar pergunta
              </Button>
            )}
            {mode !== "idle" && (
              <Button type="button" size="sm" variant="ghost" onClick={() => stop()}>
                Encerrar áudio
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                void audio.current
                  ?.play()
                  .catch(() => setNotice("Ainda não há áudio para reproduzir."))
              }
            >
              Ouvir
            </Button>
          </div>
          <div role="status" aria-live="polite" className="text-xs text-slate-700">
            {notice ||
              {
                idle: "",
                connecting: "Abrindo microfone…",
                live: "Em chamada. Fale naturalmente; você pode interromper o Axon.",
                recording: "Gravando pergunta. Toque em Enviar fala quando terminar.",
                processing: "Preparando resposta em português…",
              }[mode]}
          </div>
          {question && (
            <p className="break-words text-xs">
              <strong>Você:</strong> {question}
            </p>
          )}
          {reply && (
            <p className="break-words text-xs">
              <strong>Axon:</strong> {reply}
            </p>
          )}
          <audio ref={audio} autoPlay className="hidden" />
        </>
      )}
    </section>
  );
}
