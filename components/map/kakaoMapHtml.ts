import { Camera } from './types';

// 네이버 줌(클수록 가까움) → 카카오 레벨(작을수록 가까움).
// ponytail: 고정 오프셋 변환. 화면에서 너무 멀거나 가까우면 이 숫자만 조정.
const ZOOM_TO_LEVEL_OFFSET = 20;

/**
 * WebView 에 띄울 카카오 지도 HTML.
 * 앱 → 지도: window.__cmd({ type, ... }) 로 명령을 보낸다.
 * 지도 → 앱: { type: 'ready' | 'markerClick' | 'searchResult' | 'error' } 메시지를 보낸다.
 */
export const buildKakaoMapHtml = (jsKey: string, camera: Camera) => `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }
  .num { display: flex; align-items: center; justify-content: center; border-radius: 50%;
         border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,.35); font-weight: 700;
         font-family: sans-serif; box-sizing: border-box; }
  .photo { border-radius: 50%; border: 2px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,.35);
           object-fit: cover; background: #E5E7EB; box-sizing: border-box; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  var OFFSET = ${ZOOM_TO_LEVEL_OFFSET};
  var initial = ${JSON.stringify(camera)};
  var map, clusterer, pathLines = [], lastCenter;
  var post = function (msg) { window.ReactNativeWebView.postMessage(JSON.stringify(msg)); };
  var toLevel = function (zoom) { return Math.min(14, Math.max(1, Math.round(OFFSET - zoom))); };
  var latLng = function (c) { return new kakao.maps.LatLng(c.latitude, c.longitude); };
  var COLORS = { blue: '#5B67F5', red: '#EF4444' };

  function makeMarker(m) {
    var position = latLng(m);
    var img = m.image || {};
    var el;
    if (img.httpUri) {
      el = document.createElement('img');
      el.className = 'photo';
      el.src = img.httpUri;
      el.style.width = (m.width || 40) + 'px';
      el.style.height = (m.height || 40) + 'px';
    } else if (img.symbol) {
      var size = (img.size || 20) + 6;
      el = document.createElement('div');
      el.className = 'num';
      el.style.width = el.style.height = size + 'px';
      el.style.background = COLORS[img.symbol] || COLORS.blue;
      el.style.color = m.captionColor || '#fff';
      el.style.fontSize = (m.captionSize || 12) + 'px';
      el.textContent = m.caption || '';
    } else {
      var marker = new kakao.maps.Marker({ position: position });
      kakao.maps.event.addListener(marker, 'click', function () {
        post({ type: 'markerClick', identifier: m.identifier });
      });
      return marker;
    }
    el.addEventListener('click', function () {
      post({ type: 'markerClick', identifier: m.identifier });
    });
    return new kakao.maps.CustomOverlay({ position: position, content: el, xAnchor: 0.5, yAnchor: 0.5, clickable: true });
  }

  var handlers = {
    setMarkers: function (cmd) {
      clusterer.clear();
      clusterer.addMarkers(cmd.markers.map(makeMarker));
    },
    setPath: function (cmd) {
      pathLines.forEach(function (line) { line.setMap(null); });
      pathLines = [];
      var p = cmd.path;
      if (!p || p.coords.length < 2) return;
      var path = p.coords.map(latLng);
      pathLines = [
        new kakao.maps.Polyline({ map: map, path: path, strokeWeight: p.width + p.outlineWidth * 2, strokeColor: p.outlineColor, strokeOpacity: 1 }),
        new kakao.maps.Polyline({ map: map, path: path, strokeWeight: p.width, strokeColor: p.color, strokeOpacity: 1 }),
      ];
    },
    moveTo: function (cmd) {
      // 확대 애니메이션과 panTo 가 겹치면 경로 선이 어긋나게 그려져서, 확대는 바로 한다
      if (typeof cmd.zoom === 'number') map.setLevel(toLevel(cmd.zoom));
      // 이동 중에 지도 크기가 바뀌어도(검색 후 지도 접기) 목적지를 중심으로 유지한다
      lastCenter = latLng(cmd);
      map.panTo(lastCenter);
    },
    // 모든 점이 보이게 맞춘다. 여백은 지도 크기의 14% (예전 네이버 영역 계산과 비슷한 정도)
    fitPoints: function (cmd) {
      var bounds = new kakao.maps.LatLngBounds();
      cmd.points.forEach(function (p) { bounds.extend(latLng(p)); });
      var el = document.getElementById('map');
      var v = Math.round(el.offsetHeight * 0.14), h = Math.round(el.offsetWidth * 0.14);
      map.setBounds(bounds, v, h, v, h);
    },
    // 장소 검색 (JS 키로 동작해서 REST 키가 필요 없다)
    searchPlaces: function (cmd) {
      new kakao.maps.services.Places().keywordSearch(cmd.query, function (data, status) {
        var ok = status === kakao.maps.services.Status.OK;
        post({
          type: 'searchResult',
          id: cmd.id,
          error: status === kakao.maps.services.Status.ERROR,
          places: ok ? data.map(function (d) {
            return { name: d.place_name, address: d.address_name, latitude: Number(d.y), longitude: Number(d.x) };
          }) : [],
        });
      });
    },
  };

  window.__cmd = function (cmd) {
    try { handlers[cmd.type](cmd); } catch (e) { post({ type: 'error', message: String(e) }); }
  };

  var failTimer = setTimeout(function () { post({ type: 'error', message: 'timeout' }); }, 10000);
  var script = document.createElement('script');
  script.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=${jsKey}&autoload=false&libraries=clusterer,services';
  script.onerror = function () { clearTimeout(failTimer); post({ type: 'error', message: 'sdk load failed' }); };
  script.onload = function () {
    kakao.maps.load(function init() {
      var el = document.getElementById('map');
      var size = function () { return el.offsetWidth + 'x' + el.offsetHeight; };
      // 크기 0 인 영역에 지도를 만들면 중심이 왼쪽 위 모서리로 가므로, 배치될 때까지 기다린다
      if (!el.offsetWidth || !el.offsetHeight) return setTimeout(init, 50);
      clearTimeout(failTimer);
      map = new kakao.maps.Map(el, {
        center: latLng(initial),
        level: toLevel(typeof initial.zoom === 'number' ? initial.zoom : 10),
      });
      clusterer = new kakao.maps.MarkerClusterer({ map: map, averageCenter: true, gridSize: 40, minLevel: 2 });
      // 지도 펼치기 등으로 크기가 바뀌면 중심을 유지한 채 다시 그린다.
      // 크기가 바뀐 직후의 idle 은 이미 밀린 중심이라 저장하지 않는다.
      lastCenter = map.getCenter();
      var lastSize = size();
      kakao.maps.event.addListener(map, 'idle', function () {
        if (size() === lastSize) lastCenter = map.getCenter();
      });
      window.addEventListener('resize', function () {
        map.relayout();
        map.setCenter(lastCenter);
        lastSize = size();
      });
      post({ type: 'ready' });
    });
  };
  document.head.appendChild(script);
</script>
</body>
</html>`;
