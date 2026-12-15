import { WebView } from "react-native-webview"

import osmdBundle from "../../vendor/opensheetmusicdisplay.min.txt"

const openSheetMusicDisplayScript = osmdBundle.replace(
  /<\/script/gi,
  "<\\/script",
)

interface MusicXMLViewerProps {
  musicXML: string
  style?: object
  scrollEnabled?: boolean
  zoomEnabled?: boolean
}

export function MusicXMLViewer({
  musicXML,
  style,
  scrollEnabled = false,
  zoomEnabled = false,
}: MusicXMLViewerProps) {
  const htmlContent = `
<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script>
${openSheetMusicDisplayScript}
    </script>
    <style>
      html,
      body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
      }

      #osmd-container {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      #osmd-score {
        /* Keep the layout width set by layoutScore, even when it's wider
           than the container. */
        flex: none;
      }
    </style>
  </head>
  <body>
    <div id="osmd-container"><div id="osmd-score"></div></div>
    <script>
      const osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay(
        "osmd-score",
        {
          backend: "svg",

          // Resizing is handled by layoutScore, which picks the layout width.
          autoResize: false,
          autoBeam: true,

          drawingParameters: "compacttight",
          drawMeasureNumbers: false,
        },
      );

      // https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/issues/1372
      osmd.EngravingRules.PageBottomMargin = 0.3

      const padding = 16;
      // Widest layout to try, as a multiple of the container width. Wider
      // layouts wrap into fewer lines but get scaled down more to fit.
      const layoutWidthFactors = [1, 1.25, 1.5, 1.75, 2, 2.5, 3];

      // Returns the scale needed to fit the rendered score in the container,
      // or null if nothing measurable has rendered yet.
      function measureFitScale() {
        const container = document.getElementById("osmd-container");
        const svg = container && container.querySelector("svg");

        if (!container || !svg || !svg.getBBox) {
          return null;
        }

        const bounds = svg.getBBox();
        const containerWidth = container.clientWidth;
        const containerHeight = container.clientHeight;

        if (
          bounds.width <= 0 ||
          bounds.height <= 0 ||
          containerWidth <= 0 ||
          containerHeight <= 0
        ) {
          return null;
        }

        return Math.min(
          1,
          containerWidth / (bounds.width + padding * 2),
          containerHeight / (bounds.height + padding * 2),
        );
      }

      function renderAtWidth(width) {
        document.getElementById("osmd-score").style.width = width + "px";
        osmd.render();
      }

      // A score laid out at the container's width can wrap into so many lines
      // that it has to shrink to fit the height, leaving the sides empty. Try
      // wider layouts and keep the one that ends up with the largest notes.
      function layoutScore() {
        const container = document.getElementById("osmd-container");
        const containerWidth = container.clientWidth;

        if (containerWidth <= 0 || container.clientHeight <= 0) {
          return;
        }

        let bestWidth = containerWidth;
        let bestScale = -1;
        let renderedWidth = null;

        for (const factor of layoutWidthFactors) {
          const width = containerWidth * factor;
          renderAtWidth(width);
          renderedWidth = width;

          const scale = measureFitScale();

          if (scale === null) {
            return;
          }

          if (scale > bestScale + 0.001) {
            bestScale = scale;
            bestWidth = width;
          } else if (scale < bestScale) {
            // Past the best fit; wider layouts only shrink further.
            break;
          }

          if (scale >= 1) {
            break;
          }
        }

        if (renderedWidth !== bestWidth) {
          renderAtWidth(bestWidth);
        }

        fitScoreToContainer();

        // The layout width has done its job; let the wrapper shrink to the
        // scaled score so the container can center it.
        document.getElementById("osmd-score").style.width = "auto";
      }

      function fitScoreToContainer() {
        const container = document.getElementById("osmd-container");
        const svg = container && container.querySelector("svg");
        const scale = measureFitScale();

        if (!svg || scale === null) {
          return;
        }

        const bounds = svg.getBBox();
        const paddedWidth = bounds.width + padding * 2;
        const paddedHeight = bounds.height + padding * 2;

        svg.setAttribute(
          "viewBox",
          [
            bounds.x - padding,
            bounds.y - padding,
            paddedWidth,
            paddedHeight,
          ].join(" "),
        );
        svg.style.width = paddedWidth * scale + "px";
        svg.style.height = paddedHeight * scale + "px";
        svg.style.maxWidth = "100%";
        svg.style.maxHeight = "100%";
        svg.style.display = "block";
      }

      osmd
        .load(${JSON.stringify(musicXML)})
        .then(function () {
          let pendingFrame = null;
          const scheduleLayout = function () {
            if (pendingFrame !== null) {
              cancelAnimationFrame(pendingFrame);
            }
            pendingFrame = requestAnimationFrame(function () {
              pendingFrame = null;
              layoutScore();
            });
          };

          window.addEventListener("resize", scheduleLayout);
          scheduleLayout();
        });
    </script>
  </body>
</html>
  `

  return (
    <WebView
      style={[style]}
      originWhitelist={["*"]}
      source={{ html: htmlContent }}
      scrollEnabled={scrollEnabled}
      zoomEnabled={zoomEnabled}
    />
  )
}
