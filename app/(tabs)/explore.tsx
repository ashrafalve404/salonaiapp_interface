import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
  ScrollView,
  StatusBar,
  Alert,
} from 'react-native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';
import { voiceApi } from '@/services/api';
import { useSession } from '@/hooks/use-session';
import { SalonColors } from '@/constants/theme';

type RecordingStatus = 'idle' | 'recording' | 'processing' | 'playing';

const PulseRing = ({ isRecording }: { isRecording: boolean }) => {
  const pulse1 = useRef(new Animated.Value(1)).current;
  const pulse2 = useRef(new Animated.Value(1)).current;
  const pulse3 = useRef(new Animated.Value(1)).current;
  const opacity1 = useRef(new Animated.Value(0.6)).current;
  const opacity2 = useRef(new Animated.Value(0.4)).current;
  const opacity3 = useRef(new Animated.Value(0.2)).current;

  useEffect(() => {
    if (!isRecording) {
      pulse1.setValue(1);
      pulse2.setValue(1);
      pulse3.setValue(1);
      opacity1.setValue(0.6);
      opacity2.setValue(0.4);
      opacity3.setValue(0.2);
      return;
    }

    const makePulse = (scale: Animated.Value, opacity: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.parallel([
            Animated.timing(scale, { toValue: 2.2, duration: 900, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0, duration: 900, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(scale, { toValue: 1, duration: 0, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0.5, duration: 0, useNativeDriver: true }),
          ]),
        ])
      );

    const anim1 = makePulse(pulse1, opacity1, 0);
    const anim2 = makePulse(pulse2, opacity2, 300);
    const anim3 = makePulse(pulse3, opacity3, 600);

    anim1.start();
    anim2.start();
    anim3.start();

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
    };
  }, [isRecording]);

  if (!isRecording) return null;

  return (
    <>
      {[{ scale: pulse3, opacity: opacity3 }, { scale: pulse2, opacity: opacity2 }, { scale: pulse1, opacity: opacity1 }].map((item, i) => (
        <Animated.View
          key={i}
          style={[
            styles.pulseRing,
            { transform: [{ scale: item.scale }], opacity: item.opacity },
          ]}
        />
      ))}
    </>
  );
};

const WaveformBar = ({ isRecording, index }: { isRecording: boolean; index: number }) => {
  const anim = useRef(new Animated.Value(4)).current;

  useEffect(() => {
    if (!isRecording) {
      Animated.spring(anim, { toValue: 4, useNativeDriver: false }).start();
      return;
    }

    const randomHeight = () => Math.random() * 28 + 4;
    const animate = () => {
      Animated.sequence([
        Animated.timing(anim, {
          toValue: randomHeight(),
          duration: 100 + Math.random() * 200,
          useNativeDriver: false,
        }),
        Animated.timing(anim, {
          toValue: randomHeight(),
          duration: 100 + Math.random() * 200,
          useNativeDriver: false,
        }),
      ]).start(() => {
        if (isRecording) animate();
      });
    };

    const timer = setTimeout(animate, index * 50);
    return () => clearTimeout(timer);
  }, [isRecording]);

  return (
    <Animated.View
      style={[
        styles.waveBar,
        {
          height: anim,
          opacity: isRecording ? 1 : 0.3,
        },
      ]}
    />
  );
};

export default function VoiceScreen() {
  const [status, setStatus] = useState<RecordingStatus>('idle');
  const [transcribedText, setTranscribedText] = useState('');
  const [responseText, setResponseText] = useState('');
  const [errorText, setErrorText] = useState('');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const { sessionId, initSession } = useSession();
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    initSession();
    return () => {
      sound?.unloadAsync();
      recording?.stopAndUnloadAsync();
    };
  }, []);

  const requestPermissions = async () => {
    const { status: perm } = await Audio.requestPermissionsAsync();
    if (perm !== 'granted') {
      Alert.alert('Permission Required', 'Microphone access is needed to use voice features.');
      return false;
    }
    return true;
  };

  const startRecording = useCallback(async () => {
    setErrorText('');
    setTranscribedText('');
    setResponseText('');

    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      // Use custom WAV preset — Whisper and most FastAPI backends expect WAV/PCM
      const recordingOptions: Audio.RecordingOptions = {
        android: {
          extension: '.wav',
          outputFormat: Audio.AndroidOutputFormat.DEFAULT,
          audioEncoder: Audio.AndroidAudioEncoder.DEFAULT,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: '.wav',
          outputFormat: Audio.IOSOutputFormat.LINEARPCM,
          audioQuality: Audio.IOSAudioQuality.HIGH,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: 'audio/wav',
          bitsPerSecond: 128000,
        },
      };

      const { recording: newRecording } = await Audio.Recording.createAsync(recordingOptions);

      console.log('[Recording] Started successfully');
      setRecording(newRecording);
      setStatus('recording');

      Animated.spring(buttonScale, {
        toValue: 0.9,
        useNativeDriver: true,
        bounciness: 0,
      }).start();
    } catch (err: any) {
      console.error('[Recording] Failed to start:', err);
      setErrorText('Failed to start recording: ' + (err?.message ?? 'Unknown error'));
    }
  }, []);

  const stopRecording = useCallback(async () => {
    if (!recording) return;

    setStatus('processing');
    Animated.spring(buttonScale, {
      toValue: 1,
      useNativeDriver: true,
    }).start();

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);

      if (!uri) throw new Error('No audio file found');

      console.log('[VoiceScreen] Recording URI:', uri);
      const data = await voiceApi(uri, sessionId);

      setTranscribedText(data.transcribed_text);
      setResponseText(data.response_text);

      // Play audio response
      if (data.audio_b64 && data.audio_mime) {
        try {
          const audioPath = `${FileSystem.cacheDirectory}response_audio.mp3`;
          await FileSystem.writeAsStringAsync(audioPath, data.audio_b64, {
            encoding: FileSystem.EncodingType.Base64,
          });

          await Audio.setAudioModeAsync({
            allowsRecordingIOS: false,
            playsInSilentModeIOS: true,
          });

          const { sound: newSound } = await Audio.Sound.createAsync(
            { uri: audioPath },
            { shouldPlay: true }
          );

          setSound(newSound);
          setStatus('playing');

          newSound.setOnPlaybackStatusUpdate((playStatus) => {
            if (playStatus.isLoaded && playStatus.didJustFinish) {
              setStatus('idle');
              newSound.unloadAsync();
              setSound(null);
            }
          });
        } catch {
          setStatus('idle');
        }
      } else {
        setStatus('idle');
      }
    } catch (err: any) {
      console.error('[VoiceScreen] stopRecording error:', err);
      // Build a useful error message with actual server details
      let msg = 'Something went wrong. Please try again.';
      
      // Check if the response contains an error message from the backend
      if (err?.response?.data?.response_text) {
        // Backend returned an error in response_text
        msg = err.response.data.response_text;
      } else if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
        msg = 'Request timed out. The server is taking too long to respond.';
      } else if (!err?.response) {
        msg = `Cannot reach server at ${require('@/services/api').BASE_URL}\nCheck your IP address and network.`;
      } else if (err?.response?.status === 422) {
        const detail = JSON.stringify(err.response.data);
        msg = `Server rejected the audio (422).\n${detail}`;
      } else if (err?.response?.status === 500) {
        const detail = err.response.data?.detail ?? JSON.stringify(err.response.data);
        msg = `Server error (500): ${detail}`;
      } else if (err?.response?.status) {
        msg = `Server error ${err.response.status}: ${JSON.stringify(err.response.data)}`;
      }
      setErrorText(msg);
      setStatus('idle');
      setRecording(null);
    }
  }, [recording, sessionId]);

  const handleButtonPress = useCallback(() => {
    if (status === 'idle') {
      startRecording();
    } else if (status === 'recording') {
      stopRecording();
    }
  }, [status, startRecording, stopRecording]);

  const stopPlayback = useCallback(async () => {
    if (sound) {
      await sound.stopAsync();
      await sound.unloadAsync();
      setSound(null);
    }
    setStatus('idle');
  }, [sound]);

  const getButtonLabel = () => {
    switch (status) {
      case 'idle': return 'Tap to Speak';
      case 'recording': return 'Tap to Stop';
      case 'processing': return 'Processing...';
      case 'playing': return 'Playing...';
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'idle': return SalonColors.plum;
      case 'recording': return '#D44040';
      case 'processing': return SalonColors.roseGoldDark;
      case 'playing': return '#1A7A4A';
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={SalonColors.plumDark} />
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Voice Assistant</Text>
        <Text style={styles.headerSubtitle}>🎤 Speak naturally with your salon</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor() + '20', borderColor: getStatusColor() }]}>
          <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
          <Text style={[styles.statusText, { color: getStatusColor() }]}>
            {status === 'idle' ? 'Ready' : status.charAt(0).toUpperCase() + status.slice(1)}
          </Text>
        </View>

        {/* Main Mic Button */}
        <View style={styles.micSection}>
          <PulseRing isRecording={status === 'recording'} />
          <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
            <TouchableOpacity
              style={[
                styles.micButton,
                { backgroundColor: getStatusColor() },
                status === 'processing' && styles.micButtonDisabled,
              ]}
              onPress={status === 'playing' ? stopPlayback : handleButtonPress}
              disabled={status === 'processing'}
              activeOpacity={0.85}
            >
              <Text style={styles.micIcon}>
                {status === 'playing' ? '⏹' : status === 'processing' ? '⏳' : '🎤'}
              </Text>
            </TouchableOpacity>
          </Animated.View>
          <Text style={styles.micLabel}>{getButtonLabel()}</Text>
        </View>

        {/* Waveform Visualizer */}
        <View style={styles.waveformContainer}>
          {Array.from({ length: 24 }, (_, i) => (
            <WaveformBar key={i} isRecording={status === 'recording'} index={i} />
          ))}
        </View>

        {/* Error Message */}
        {errorText ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{errorText}</Text>
          </View>
        ) : null}

        {/* Transcription Card */}
        {transcribedText ? (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>🗣 You said</Text>
            </View>
            <Text style={styles.cardBody}>{transcribedText}</Text>
          </View>
        ) : null}

        {/* Response Card */}
        {responseText ? (
          <View style={[styles.card, styles.responseCard]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>✨ Salon Assistant</Text>
              {status === 'playing' && (
                <TouchableOpacity onPress={stopPlayback} style={styles.stopPlayBtn}>
                  <Text style={styles.stopPlayText}>⏹ Stop</Text>
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.responseBody}>{responseText}</Text>
          </View>
        ) : null}

        {/* Tips */}
        {status === 'idle' && !transcribedText && !errorText && (
          <View style={styles.tipsCard}>
            <Text style={styles.tipsTitle}>💡 Try saying...</Text>
            {[
              '"Book a hair appointment for tomorrow"',
              '"What services do you offer?"',
              '"What are your opening hours?"',
              '"Cancel my appointment"',
            ].map((tip, i) => (
              <View key={i} style={styles.tipItem}>
                <View style={styles.tipDot} />
                <Text style={styles.tipText}>{tip}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: SalonColors.cream,
  },
  header: {
    backgroundColor: SalonColors.plum,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) + 12 : 54,
    paddingBottom: 20,
    paddingHorizontal: 20,
    shadowColor: SalonColors.plumDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: SalonColors.white,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: SalonColors.roseGoldLight,
    marginTop: 4,
    letterSpacing: 0.3,
  },
  scrollContent: {
    padding: 20,
    alignItems: 'center',
    gap: 20,
    paddingBottom: 40,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  micSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
    height: 180,
    width: 180,
  },
  pulseRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    borderColor: '#D44040',
    backgroundColor: 'rgba(212,64,64,0.1)',
  },
  micButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 10,
  },
  micButtonDisabled: {
    opacity: 0.7,
  },
  micIcon: {
    fontSize: 48,
  },
  micLabel: {
    position: 'absolute',
    bottom: -28,
    fontSize: 15,
    fontWeight: '600',
    color: SalonColors.charcoal,
    letterSpacing: 0.3,
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    height: 44,
    marginTop: 16,
    paddingHorizontal: 20,
  },
  waveBar: {
    width: 4,
    borderRadius: 2,
    backgroundColor: SalonColors.plumLight,
  },
  errorCard: {
    width: '100%',
    backgroundColor: '#FFF2F2',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: SalonColors.errorRed + '40',
  },
  errorText: {
    color: SalonColors.errorRed,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  card: {
    width: '100%',
    backgroundColor: SalonColors.white,
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: SalonColors.roseGoldLight,
  },
  responseCard: {
    backgroundColor: SalonColors.plum,
    borderColor: SalonColors.plumLight,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: SalonColors.roseGold,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  cardBody: {
    fontSize: 16,
    color: SalonColors.charcoal,
    lineHeight: 24,
  },
  responseBody: {
    fontSize: 16,
    color: SalonColors.white,
    lineHeight: 24,
  },
  stopPlayBtn: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  stopPlayText: {
    color: SalonColors.white,
    fontSize: 12,
    fontWeight: '600',
  },
  tipsCard: {
    width: '100%',
    backgroundColor: SalonColors.creamDark,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: SalonColors.roseGoldLight,
    gap: 10,
  },
  tipsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: SalonColors.plum,
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: SalonColors.roseGold,
  },
  tipText: {
    fontSize: 14,
    color: SalonColors.charcoal,
    fontStyle: 'italic',
    flex: 1,
    lineHeight: 20,
  },
});
