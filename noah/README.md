# 노아 온라인

아이디를 만들고 캐릭터를 키우는 픽셀 사냥 RPG. 한 방에 열 명까지 실시간으로 함께해요.
화면(`public`)과 서버(`src/index.js`)가 이 폴더에 모두 들어 있어요.

게임 주소: https://noah.net-zose.workers.dev

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/netzose/woorisai/tree/main/noah)

## 여는 방법 (처음 한 번)

1. 위 단추를 누르고 Cloudflare에 가입하거나 로그인해요. 무료이고 카드가 필요 없어요.
2. GitHub 계정을 연결하고, 나머지는 그대로 둔 채 **Create and deploy**를 눌러요.
3. 2~3분 뒤 나오는 `https://noah.….workers.dev` 주소가 게임 주소예요.
4. **내가 가장 먼저 가입하세요.** 처음 가입한 아이디가 서버 주인이 되고, 주인만 `전설` 닉네임과 핫타임을 쓸 수 있어요.

## 알아 둘 것

- 비밀번호는 서버로 보내지 않고, 폰에서 여러 번 갈아 만든 열쇠만 보내요. 서버는 그 열쇠도 다시 갈아 보관해요.
- 이메일을 받지 않아서 비밀번호를 잊으면 찾을 수 없어요.
- 사냥 결과는 각자의 폰에서 계산해요. 그래서 기록을 고치는 부정행위까지 막지는 못해요.
- 무료 한도(하루 요청 10만 번)를 넘으면 그날은 멈추고, 한국 시간 아침 9시에 다시 열려요.

## 개발용

```
npm install
npm run dev
```

## 몬스터 그림 출처

몬스터 바탕 그림은 Pixel Frog(Pixel Adventure 2, Pirate Bomb, Kings and Pigs, Treasure Hunters)와 0x72(Dungeon Tileset II)의 CC0 그림이고, 색과 소품을 바꾸어 썼습니다.
