
let kakaoSdkPromise = null;

const KAKAO_KEY = import.meta.env.VITE_KAKAO_MAP_KEY;

export function loadKakaoSDK() {
  if (kakaoSdkPromise) {
    return kakaoSdkPromise;
  }

  kakaoSdkPromise = new Promise((resolve, reject) => {
    if (!KAKAO_KEY) {
      reject(new Error("카카오 지도 API 키가 없습니다."));
      return;
    }

    const finishLoading = () => {
      if (!window.kakao?.maps?.load) {
        reject(new Error("카카오 지도 SDK를 불러오지 못했습니다."));
        return;
      }

      window.kakao.maps.load(() => {
        if (!window.kakao.maps.services?.Geocoder) {
          reject(
            new Error(
              "주소 검색 라이브러리를 불러오지 못했습니다. SDK 주소에 libraries=services가 있는지 확인해 주세요."
            )
          );
          return;
        }

        resolve(window.kakao);
      });
    };

    const existingScript = document.querySelector(
      'script[data-kakao-map-sdk="true"]'
    );

    if (existingScript) {
      if (window.kakao?.maps) {
        finishLoading();
      } else {
        existingScript.addEventListener("load", finishLoading, {
          once: true,
        });

        existingScript.addEventListener(
          "error",
          () => reject(new Error("카카오 지도 SDK 로드 실패")),
          { once: true }
        );
      }

      return;
    }

    const script = document.createElement("script");

    script.src =
      `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_KEY}&autoload=false&libraries=services`;

    script.async = true;
    script.dataset.kakaoMapSdk = "true";

    script.onload = finishLoading;

    script.onerror = () => {
      reject(new Error("카카오 지도 SDK 로드 실패"));
    };

    document.head.appendChild(script);
  }).catch((error) => {
    kakaoSdkPromise = null;
    throw error;
  });

  return kakaoSdkPromise;
}
