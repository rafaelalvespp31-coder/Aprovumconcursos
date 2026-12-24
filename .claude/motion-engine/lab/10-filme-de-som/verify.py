"""Prova: redesenha a figura a partir do áudio do MP4 entregue (após AAC) e compara com o quadro do vídeo no mesmo instante."""
import subprocess, sys, numpy as np, cv2
v = sys.argv[1]; x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', v, '-f', 'f32le', '-ac', '2', '-ar', '48000', '-']), '<f4').reshape(-1, 2); R = []
for t in (3.7, 5.9, 8.0, 10.0):
    f = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', v, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']), np.uint8).reshape(720, 1280); i = int(t*48000); s = x[i-800:i+1600]/.52*10**(4.5/20); im = np.zeros((720, 1280), np.uint8)
    cv2.polylines(im, [np.int32(np.c_[640+s[:, 0]*330, 360-s[:, 1]*330])], False, 255, 2, cv2.LINE_AA); near = cv2.dilate(np.uint8(f > 110), np.ones((9, 9))); R.append(float((near[im > 128] > 0).mean())); print(f't={t}s: {R[-1]*100:.1f}% do traço reconstruído do áudio cai sobre a linha do vídeo')
