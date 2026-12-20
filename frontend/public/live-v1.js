// One frame at a time. No camera pixels leave this worker.
let detector
self.onmessage = async ({ data }) => {
  try {
    if (data.model) {
      self.exports = {}
      importScripts('/vision-v1/vision.js')
      const { FilesetResolver, ObjectDetector } = self.exports
      delete self.exports
      const files = await FilesetResolver.forVisionTasks(self.location.origin + '/vision-v1')
      detector = await ObjectDetector.createFromOptions(files, {
        baseOptions: { modelAssetPath: data.model, delegate: 'CPU' },
        runningMode: 'IMAGE', categoryAllowlist: ['banana'], scoreThreshold: .4, maxResults: 6
      })
      postMessage({ ready: true })
      return
    }
    const { width, height } = data.frame
    const boxes = detector.detect(data.frame).detections.map(d => {
      const b = d.boundingBox
      const x = Math.max(0, b.originX/width), y = Math.max(0, b.originY/height)
      return { x, y, w: Math.min(1, (b.originX+b.width)/width)-x,
        h: Math.min(1, (b.originY+b.height)/height)-y }
    }).filter(b => b.w > 0 && b.h > 0)
    postMessage({ boxes })
  } catch {
    postMessage({ unavailable: true })
  } finally { data.frame?.close() }
}
