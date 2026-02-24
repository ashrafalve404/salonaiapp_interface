import axios from 'axios';

// ⚠️ Replace with your local machine's IP address when testing on a physical device.
// For Android emulator use: http://10.0.2.2:8000
// For iOS simulator use: http://localhost:8000
// For physical device use: http://YOUR_LOCAL_IP:8000
export const BASE_URL = 'http://10.0.2.2:8000';

const ADMIN_KEY = 'YOUR_ADMIN_KEY'; // Replace with your admin key

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
});

export interface ChatResponse {
  response: string;
}

export interface VoiceResponse {
  transcribed_text: string;
  response_text: string;
  audio_b64: string;
  audio_mime: string;
}

export interface TranscribeResponse {
  transcribed_text: string;
}

export interface Appointment {
  id: number;
  name: string;
  service: string;
  date: string;
  time: string;
  status: string;
}

export interface AppointmentsResponse {
  appointments: Appointment[];
}

export const chatApi = async (
  message: string,
  sessionId?: string
): Promise<ChatResponse> => {
  const params: Record<string, string> = { message };
  if (sessionId) params.session_id = sessionId;
  const response = await api.post<ChatResponse>('/chat', null, { params });
  return response.data;
};

export const voiceApi = async (
  audioUri: string,
  sessionId?: string
): Promise<VoiceResponse> => {
  console.log('[VoiceAPI] Starting upload, URI:', audioUri);

  // Extract extension from actual file URI (e.g. .wav, .m4a, .3gp)
  const uriParts = audioUri.split('.');
  const ext = uriParts[uriParts.length - 1]?.toLowerCase() || 'wav';
  const mimeMap: Record<string, string> = {
    wav: 'audio/wav',
    m4a: 'audio/m4a',
    mp4: 'audio/mp4',
    '3gp': 'audio/3gpp',
    aac: 'audio/aac',
    mp3: 'audio/mpeg',
  };
  const mimeType = mimeMap[ext] ?? 'audio/wav';
  const fileName = `recording.${ext}`;

  console.log('[VoiceAPI] Format detected — ext:', ext, 'mime:', mimeType);

  const formData = new FormData();
  formData.append('file', {
    uri: audioUri,
    type: mimeType,
    name: fileName,
  } as any);

  const params: Record<string, string> = {};
  if (sessionId) params.session_id = sessionId;

  try {
    console.log('[VoiceAPI] Sending to:', BASE_URL + '/voice', 'params:', params);
    const response = await api.post<VoiceResponse>('/voice', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      params,
      timeout: 60000, // Voice processing can take longer — 60s timeout
    });
    console.log('[VoiceAPI] Success! transcribed_text:', response.data.transcribed_text);
    return response.data;
  } catch (error: any) {
    console.error('[VoiceAPI] ERROR:', {
      message: error?.message,
      status: error?.response?.status,
      data: error?.response?.data,
      code: error?.code,
    });
    throw error;
  }
};

export const transcribeApi = async (
  audioUri: string
): Promise<TranscribeResponse> => {
  const formData = new FormData();
  formData.append('file', {
    uri: audioUri,
    type: 'audio/wav',
    name: 'recording.wav',
  } as any);

  const response = await api.post<TranscribeResponse>('/transcribe', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 30000,
  });
  return response.data;
};


export const getAppointmentsApi = async (
  status: string = 'booked'
): Promise<AppointmentsResponse> => {
  const response = await api.get<AppointmentsResponse>('/appointments', {
    params: { status },
    headers: { 'X-Admin-Key': ADMIN_KEY },
  });
  return response.data;
};

export const deleteAppointmentApi = async (
  appointmentId: number
): Promise<void> => {
  await api.delete(`/appointments/${appointmentId}`, {
    headers: { 'X-Admin-Key': ADMIN_KEY },
  });
};
