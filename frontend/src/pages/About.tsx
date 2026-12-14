function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="grid gap-6 border-t border-ink/80 py-12 sm:py-16 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
      <h2 id={`${id}-h`} className="text-[clamp(1.7rem,3vw,2.5rem)] leading-[1]" style={{ fontStretch: '84%' }}>
        {title}
      </h2>
      <div className="max-w-[44rem] space-y-4 text-[1.05rem] leading-[1.7]">{children}</div>
    </section>
  )
}

export default function About() {
  return (
    <main className="px-5 pb-24 pt-28 sm:px-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="max-w-4xl pb-14">
          <p className="mono mb-4 text-sm text-ink-2">Tentang BananaLens</p>
          <h1 className="text-[clamp(2.4rem,6vw,5.4rem)] leading-[0.93]" style={{ fontStretch: '78%', fontWeight: 720 }}>
            Informasi kematangan pisang dari foto
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-2">
            BananaLens menganalisis foto pisang dan mengelompokkannya ke empat tahap kematangan. Hasil disertai skor tiap kelas dan Grad-CAM untuk melihat bagian gambar yang memengaruhi prediksi.
          </p>
        </header>

        <Block id="produk" title="Cara kerja">
          <p>Pilih foto atau gunakan kamera. BananaLens mengolah gambar di server dan menampilkan tahap kematangan beserta skor model. Grad-CAM dapat diminta terpisah sebagai peta visual kontribusi gambar terhadap prediksi.</p>
          <p>Foto diproses sementara untuk menghasilkan prediksi dan tidak disimpan oleh aplikasi.</p>
        </Block>

        <Block id="kelas" title="Empat tahap kematangan">
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>Mentah:</strong> kulit dominan hijau.</li>
            <li><strong>Setengah matang:</strong> warna hijau mulai bercampur kuning.</li>
            <li><strong>Matang:</strong> kulit dominan kuning.</li>
            <li><strong>Terlalu matang:</strong> bintik cokelat semakin terlihat.</li>
          </ul>
        </Block>

        <Block id="dataset" title="Data dan model">
          <p>Model dilatih pada BananaID, yang mencakup lima varietas pisang dan empat kelas kematangan. EfficientNet-B0 dipilih setelah dibandingkan dengan MobileNetV2.</p>
          <dl className="mono grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 border-y border-line py-4 text-[0.92rem]">
            <dt className="text-ink-2">Model</dt><dd>EfficientNet-B0</dd>
            <dt className="text-ink-2">Input</dt><dd>224 × 224 px (RGB)</dd>
            <dt className="text-ink-2">Parameter</dt><dd>4.012.672</dd>
            <dt className="text-ink-2">Kelas keluaran</dt><dd>4</dd>
            <dt className="text-ink-2">Perangkat inferensi</dt><dd>CPU</dd>
          </dl>
        </Block>

        <Block id="hasil" title="Hasil pengujian">
          <p>Pada 296 gambar uji, model mengklasifikasikan 261 dengan benar: akurasi <strong>88,18%</strong> dan macro F1-score <strong>88,01%</strong>. Rincian per kelas dan matriks konfusi tersedia di halaman <a className="text-jungle underline underline-offset-2" href="/evaluasi">Evaluasi model</a>.</p>
          <p>Model memberi perkiraan berdasarkan tampilan warna dan tekstur; hasilnya bukan pengukuran rasa, kadar gula, atau kekerasan buah.</p>
        </Block>

        <Block id="gradcam" title="Visualisasi Grad-CAM">
          <p>Grad-CAM menyorot area gambar yang berkontribusi pada prediksi. Peta ini membantu memahami respons model, tetapi bukan penanda batas atau lokasi objek.</p>
        </Block>

        <Block id="referensi" title="Teknologi">
          <ul className="list-disc space-y-2 pl-5">
            <li>PyTorch dan EfficientNet-B0 untuk klasifikasi gambar.</li>
            <li>FastAPI untuk pemrosesan prediksi dan Grad-CAM.</li>
            <li>React, Vite, dan Three.js untuk antarmuka web.</li>
          </ul>
        </Block>
      </div>
    </main>
  )
}
