/** The few words there are, in other languages. They are written down once, in English, where they are used: `say('Go on')`. A word that is not in here stays English.
 * What he sees in the world has no words, except its names in clay; those stay as they are. */
import { settings } from '../core/settings';

/** In the order of the columns below. */
export const LANGUAGES = [
  ['de', 'Deutsch'],
  ['fr', 'Français'],
  ['es', 'Español'],
  ['pt', 'Português'],
  ['it', 'Italiano'],
  ['pl', 'Polski'],
  ['ru', 'Русский'],
  ['ja', '日本語'],
  ['zh', '简体中文'],
  ['ko', '한국어'],
] as const;

// prettier-ignore
export const WORDS: Record<string, readonly string[]> = {
  'One moment…': ['Einen Moment …', 'Un instant…', 'Un momento…', 'Um momento…', 'Un momento…', 'Chwileczkę…', 'Минутку…', 'ちょっと待ってね…', '请稍等…', '잠시만요…'],
  'Paused': ['Pause', 'Pause', 'Pausa', 'Pausa', 'Pausa', 'Pauza', 'Пауза', 'ポーズ', '暂停', '일시정지'],
  'Pause': ['Pause', 'Pause', 'Pausa', 'Pausa', 'Pausa', 'Pauza', 'Пауза', 'ポーズ', '暂停', '일시정지'],
  'Go on': ['Weiter', 'Continuer', 'Seguir', 'Continuar', 'Continua', 'Graj dalej', 'Продолжить', 'つづける', '继续', '계속하기'],
  'Back to the last stamp': ['Zurück zum letzten Stempel', 'Retour au dernier tampon', 'Volver al último sello', 'Voltar ao último carimbo', 'Torna all’ultimo timbro', 'Wróć do ostatniej pieczęci', 'К последней печати', '最後のスタンプに戻る', '回到上一个印章', '마지막 도장으로 돌아가기'],
  'Levels': ['Level', 'Niveaux', 'Niveles', 'Fases', 'Livelli', 'Poziomy', 'Уровни', 'ステージ', '关卡', '레벨'],
  'Settings': ['Einstellungen', 'Options', 'Ajustes', 'Opções', 'Impostazioni', 'Ustawienia', 'Настройки', '設定', '设置', '설정'],
  'Quit': ['Beenden', 'Quitter', 'Salir', 'Sair', 'Esci', 'Wyjdź', 'Выйти', 'ゲームを終了', '退出', '종료'],
  'Back': ['Zurück', 'Retour', 'Atrás', 'Voltar', 'Indietro', 'Wstecz', 'Назад', 'もどる', '返回', '뒤로'],
  'Controls': ['Steuerung', 'Commandes', 'Controles', 'Controles', 'Comandi', 'Sterowanie', 'Управление', '操作', '操作方式', '조작'],
  '{0}, place {1}, {2} of {3} hollows found': ['{0}, Ort {1}, {2} von {3} Mulden gefunden', '{0}, lieu {1}, {2} creux trouvés sur {3}', '{0}, lugar {1}, {2} de {3} huecos encontrados', '{0}, lugar {1}, {2} de {3} covas encontradas', '{0}, luogo {1}, {2} conche trovate su {3}', '{0}, miejsce {1}, znalezione zagłębienia: {2} z {3}', '{0}, место {1}, найдено ямок: {2} из {3}', '{0} {1}、くぼみ {2}/{3}', '{0}，第 {1} 处，找到凹坑 {2}/{3}', '{0}, {1}번째 장소, 찾은 구덩이 {2}/{3}'],
  '{0} of {1} came home': ['{0} von {1} kamen heim', '{0} sur {1} sont rentrés', '{0} de {1} llegaron a casa', '{0} de {1} chegaram em casa', '{0} su {1} sono tornati a casa', 'Do domu wróciło {0} z {1}', 'Домой вернулось {0} из {1}', '{1}のうち{0}が帰宅', '{1} 份中有 {0} 份回了家', '{1}개 중 {0}개가 집에 옴'],
  '{0} of {1} came home, in {2}': ['{0} von {1} kamen heim, in {2}', '{0} sur {1} sont rentrés, en {2}', '{0} de {1} llegaron a casa, en {2}', '{0} de {1} chegaram em casa, em {2}', '{0} su {1} sono tornati a casa, in {2}', 'Do domu wróciło {0} z {1}, czas {2}', 'Домой вернулось {0} из {1}, время {2}', '{1}のうち{0}が帰宅、タイム {2}', '{1} 份中有 {0} 份回了家，用时 {2}', '{1}개 중 {0}개가 집에 옴, 기록 {2}'],
  'He begins there whole. What he has found is kept.': ['Er beginnt dort ganz. Was er gefunden hat, bleibt.', 'Il y commence entier. Ce qu’il a trouvé reste acquis.', 'Empieza allí entero. Lo que ha encontrado se conserva.', 'Ele começa lá inteiro. O que encontrou fica guardado.', 'Lì ricomincia intero. Quello che ha trovato resta.', 'Zaczyna tam w całości. To, co znalazł, zostaje.', 'Там он начнёт целым. Найденное сохранится.', '元の大きさでそこから始まります。見つけたものは残ります。', '他会完整地从那里开始，已找到的都会保留。', '온전한 몸으로 그곳에서 시작합니다. 찾은 것은 그대로 남습니다.'],
  'His best round here: {0}': ['Seine beste Runde hier: {0}', 'Son meilleur passage ici : {0}', 'Su mejor vuelta aquí: {0}', 'A melhor volta dele aqui: {0}', 'Il suo miglior giro qui: {0}', 'Jego najlepszy przebieg tutaj: {0}', 'Его лучший забег здесь: {0}', 'ここでのベスト：{0}', '在这里的最佳成绩：{0}', '여기서의 최고 기록: {0}'],
  'It runs along, in pale clay': ['Sie läuft mit, aus blassem Ton', 'Il court à côté, en argile pâle', 'Corre a su lado, en arcilla pálida', 'Ela corre junto, em argila clara', 'Corre insieme, in argilla chiara', 'Biegnie obok, z jasnej gliny', 'Он бежит рядом, из бледной глины', '白い粘土の姿でいっしょに走る', '用浅色黏土陪他一起跑', '옅은 점토로 함께 달리기'],
  'Begin there': ['Dort beginnen', 'Commencer ici', 'Empezar allí', 'Começar lá', 'Comincia da lì', 'Zacznij tam', 'Начать там', 'ここから始める', '从那里开始', '거기서 시작'],
  'Sound': ['Ton', 'Son', 'Sonido', 'Som', 'Audio', 'Dźwięk', 'Звук', 'サウンド', '声音', '소리'],
  'Volume': ['Lautstärke', 'Volume', 'Volumen', 'Volume', 'Volume', 'Głośność', 'Громкость', '音量', '音量', '음량'],
  'Music': ['Musik', 'Musique', 'Música', 'Música', 'Musica', 'Muzyka', 'Музыка', '音楽', '音乐', '음악'],
  'Noises': ['Geräusche', 'Bruitages', 'Ruidos', 'Efeitos', 'Rumori', 'Odgłosy', 'Шумы', '効果音', '音效', '효과음'],
  'Sound off': ['Ton aus', 'Couper le son', 'Sin sonido', 'Sem som', 'Audio spento', 'Wycisz', 'Без звука', '消音', '静音', '음소거'],
  'Picture and hand': ['Bild und Hand', 'Image et manette', 'Imagen y mando', 'Imagem e controle', 'Immagine e mano', 'Obraz i pad', 'Картинка и вибрация', '画面と振動', '画面与震动', '화면과 진동'],
  'Language': ['Sprache', 'Langue', 'Idioma', 'Idioma', 'Lingua', 'Język', 'Язык', '言語', '语言', '언어'],
  'Full screen': ['Vollbild', 'Plein écran', 'Pantalla completa', 'Tela cheia', 'Schermo intero', 'Pełny ekran', 'Полный экран', '全画面', '全屏', '전체 화면'],
  'Less shaking': ['Weniger Wackeln', 'Moins de secousses', 'Menos temblor', 'Menos tremor', 'Meno scossoni', 'Mniej wstrząsów', 'Меньше тряски', '画面の揺れを減らす', '减少画面晃动', '화면 흔들림 줄이기'],
  'Vibration': ['Vibration', 'Vibrations', 'Vibración', 'Vibração', 'Vibrazione', 'Wibracje', 'Вибрация', '振動', '震动', '진동'],
  'To make it kinder': ['Wenn es netter sein soll', 'Pour plus de douceur', 'Para hacerlo más amable', 'Para deixar mais fácil', 'Per renderlo più gentile', 'Żeby było łagodniej', 'Чтобы было добрее', 'やさしくする', '更温和一些', '더 너그럽게'],
  'Speed': ['Tempo', 'Vitesse', 'Velocidad', 'Velocidade', 'Velocità', 'Tempo', 'Скорость', 'はやさ', '速度', '속도'],
  'Lost clay can always be called back': ['Verlorener Ton lässt sich immer zurückrufen', 'L’argile perdue revient toujours à l’appel', 'La arcilla perdida siempre vuelve al llamarla', 'A argila perdida sempre volta quando chamada', 'L’argilla persa si può sempre richiamare', 'Utraconą glinę zawsze można przywołać', 'Потерянную глину всегда можно позвать назад', 'なくした粘土はいつでも呼び戻せる', '丢失的黏土总能叫回来', '잃은 점토를 언제나 다시 부를 수 있음'],
  'Press down stays down until pressed again': ['Ducken bleibt an, bis man wieder drückt', 'S’aplatir reste actif jusqu’au prochain appui', 'Aplastarse se mantiene hasta volver a pulsar', 'Achatar fica ativo até apertar de novo', 'Schiacciarsi resta attivo finché non ripremi', 'Spłaszczenie trwa do ponownego naciśnięcia', 'Прижаться: до повторного нажатия', 'つぶれるボタンを切り替え式にする', '压扁改为按一下切换', '납작해지기를 한 번 누를 때마다 전환'],
  'Keyboard': ['Tastatur', 'Clavier', 'Teclado', 'Teclado', 'Tastiera', 'Klawiatura', 'Клавиатура', 'キーボード', '键盘', '키보드'],
  'Change the keys': ['Tasten ändern', 'Changer les touches', 'Cambiar las teclas', 'Mudar as teclas', 'Cambia i tasti', 'Zmień klawisze', 'Изменить клавиши', 'キーを変更', '更改按键', '키 바꾸기'],
  'Press a key': ['Taste drücken', 'Appuyez sur une touche', 'Pulsa una tecla', 'Aperte uma tecla', 'Premi un tasto', 'Naciśnij klawisz', 'Нажмите клавишу', 'キーを押してください', '请按一个键', '키를 누르세요'],
  'Keys': ['Tasten', 'Touches', 'Teclas', 'Teclas', 'Tasti', 'Klawisze', 'Клавиши', 'キー', '按键', '키'],
  'The usual keys': ['Die üblichen Tasten', 'Touches habituelles', 'Las teclas de siempre', 'Teclas padrão', 'I tasti soliti', 'Domyślne klawisze', 'Обычные клавиши', '最初のキーに戻す', '恢复默认按键', '기본 키로'],
  'Left': ['Links', 'Gauche', 'Izquierda', 'Esquerda', 'Sinistra', 'Lewo', 'Влево', '左', '左', '왼쪽'],
  'Right': ['Rechts', 'Droite', 'Derecha', 'Direita', 'Destra', 'Prawo', 'Вправо', '右', '右', '오른쪽'],
  'Walk': ['Gehen', 'Marcher', 'Andar', 'Andar', 'Camminare', 'Chodzenie', 'Идти', '歩く', '行走', '걷기'],
  'Jump': ['Springen', 'Sauter', 'Saltar', 'Pular', 'Saltare', 'Skok', 'Прыжок', 'ジャンプ', '跳跃', '점프'],
  'Press down': ['Platt machen', 'S’aplatir', 'Aplastarse', 'Achatar-se', 'Schiacciarsi', 'Spłaszczenie', 'Прижаться', 'つぶれる', '压扁', '납작해지기'],
  'Spring': ['Hochschnellen', 'Bondir', 'Gran salto', 'Salto com mola', 'Balzo', 'Wybicie', 'Пружина', '大ジャンプ', '弹跳', '크게 뛰기'],
  'Slam': ['Aufstampfen', 'S’écraser', 'Golpe al suelo', 'Queda pesada', 'Schianto', 'Uderzenie', 'Удар вниз', 'ドスン落ち', '重砸', '내려찍기'],
  'Throw clay': ['Ton werfen', 'Lancer de l’argile', 'Lanzar arcilla', 'Jogar argila', 'Lanciare argilla', 'Rzut gliną', 'Бросить глину', '粘土を投げる', '扔黏土', '점토 던지기'],
  'Aim up': ['Nach oben zielen', 'Viser en haut', 'Apuntar arriba', 'Mirar para cima', 'Mirare in alto', 'Celowanie w górę', 'Целиться вверх', '上をねらう', '向上瞄准', '위로 겨누기'],
  'Call it back': ['Zurückrufen', 'La rappeler', 'Llamarla', 'Chamar de volta', 'Richiamarla', 'Przywołanie', 'Позвать назад', '呼び戻す', '叫回来', '다시 부르기'],
  'Left or A': ['Links oder A', 'Gauche ou A', 'Izquierda o A', 'Esquerda ou A', 'Sinistra o A', 'Lewo lub A', 'Влево или A', '← または A', '← 或 A', '← 또는 A'],
  'Right or D': ['Rechts oder D', 'Droite ou D', 'Derecha o D', 'Direita ou D', 'Destra o D', 'Prawo lub D', 'Вправо или D', '→ または D', '→ 或 D', '→ 또는 D'],
  'X or Space': ['X oder Leertaste', 'X ou Espace', 'X o Espacio', 'X ou Espaço', 'X o Spazio', 'X lub spacja', 'X или пробел', 'X または スペース', 'X 或 空格', 'X 또는 스페이스'],
  'Down or S': ['Unten oder S', 'Bas ou S', 'Abajo o S', 'Baixo ou S', 'Giù o S', 'Dół lub S', 'Вниз или S', '↓ または S', '↓ 或 S', '↓ 또는 S'],
  'C, J or E': ['C, J oder E', 'C, J ou E', 'C, J o E', 'C, J ou E', 'C, J o E', 'C, J lub E', 'C, J или E', 'C、J、E', 'C、J 或 E', 'C, J 또는 E'],
  'Up or W': ['Oben oder W', 'Haut ou W', 'Arriba o W', 'Cima ou W', 'Su o W', 'Góra lub W', 'Вверх или W', '↑ または W', '↑ 或 W', '↑ 또는 W'],
  'Z, K or Q': ['Z, K oder Q', 'Z, K ou Q', 'Z, K o Q', 'Z, K ou Q', 'Z, K o Q', 'Z, K lub Q', 'Z, K или Q', 'Z、K、Q', 'Z、K 或 Q', 'Z, K 또는 Q'],
  '{0}. Hold it on anything bouncy': ['{0}. Auf allem Federnden halten', '{0}. Maintenir sur ce qui rebondit', '{0}. Mantén sobre lo que rebote', '{0}. Segure em tudo que quica', '{0}. Tieni premuto su ciò che rimbalza', '{0}. Przytrzymaj na sprężystym', '{0}. На пружинящем держать', '{0}。はずむ物の上では長押し', '{0}。在有弹性的东西上按住', '{0}. 통통 튀는 것 위에서는 길게'],
  '{0}: once to press, once to let go': ['{0}: einmal an, einmal aus', '{0} : une fois pour s’aplatir, une fois pour relâcher', '{0}: una vez para aplastarse, otra para soltar', '{0}: uma vez para achatar, outra para soltar', '{0}: una volta per schiacciarsi, una per lasciare', '{0}: raz, by spłaszczyć, raz, by puścić', '{0}: раз — прижаться, ещё раз — отпустить', '{0}：1回でつぶれ、もう1回でもどる', '{0}：按一次压扁，再按一次松开', '{0}: 한 번 누르면 납작, 다시 누르면 원래대로'],
  'Hold {0}': ['{0} halten', 'Maintenir {0}', 'Mantén {0}', 'Segure {0}', 'Tieni premuto {0}', 'Przytrzymaj {0}', 'Держать {0}', '{0} を長押し', '按住 {0}', '{0} 길게 누르기'],
  'Press down, then jump': ['Platt machen, dann springen', 'S’aplatir, puis sauter', 'Aplastarse y luego saltar', 'Achate-se e depois pule', 'Schiacciati, poi salta', 'Spłaszcz się, potem skocz', 'Прижаться, потом прыгнуть', 'つぶれてからジャンプ', '先压扁，再跳', '납작해진 다음 점프'],
  'Press down while in the air': ['In der Luft platt machen', 'S’aplatir en l’air', 'Aplastarse en el aire', 'Achate-se no ar', 'Schiacciati in aria', 'Spłaszcz się w powietrzu', 'Прижаться в воздухе', '空中でつぶれる', '在空中压扁', '공중에서 납작해지기'],
  '{0}. Hold to throw far': ['{0}. Halten wirft weiter', '{0}. Maintenir pour lancer loin', '{0}. Mantén para lanzar lejos', '{0}. Segure para jogar longe', '{0}. Tieni premuto per lanciare lontano', '{0}. Przytrzymaj, by rzucić daleko', '{0}. Держать — бросок дальше', '{0}。長押しで遠くへ', '{0}。按住可扔得更远', '{0}. 길게 누르면 멀리'],
  'Hold {0} while you throw': ['{0} halten beim Werfen', 'Maintenir {0} en lançant', 'Mantén {0} al lanzar', 'Segure {0} ao jogar', 'Tieni premuto {0} mentre lanci', 'Przytrzymaj {0} przy rzucie', 'Держать {0} при броске', '投げるときに {0} を長押し', '扔的时候按住 {0}', '던질 때 {0} 길게'],
  'Esc or P': ['Esc oder P', 'Échap ou P', 'Esc o P', 'Esc ou P', 'Esc o P', 'Esc lub P', 'Esc или P', 'Esc または P', 'Esc 或 P', 'Esc 또는 P'],
  'Stick or d-pad': ['Stick oder Steuerkreuz', 'Stick ou croix', 'Stick o cruceta', 'Analógico ou direcional', 'Levetta o croce', 'Gałka lub krzyżak', 'Стик или крестовина', 'スティックか十字ボタン', '摇杆或方向键', '스틱 또는 십자키'],
  'Stick down, or a trigger': ['Stick nach unten oder ein Trigger', 'Stick vers le bas, ou une gâchette', 'Stick abajo, o un gatillo', 'Analógico para baixo, ou um gatilho', 'Levetta giù, o un grilletto', 'Gałka w dół lub spust', 'Стик вниз или курок', 'スティック下、またはトリガー', '摇杆向下，或扳机键', '스틱 아래 또는 트리거'],
  'Press down, then A': ['Platt machen, dann A', 'S’aplatir, puis A', 'Aplastarse y luego A', 'Achate-se e depois A', 'Schiacciati, poi A', 'Spłaszcz się, potem A', 'Прижаться, потом A', 'つぶれてから A', '先压扁，再按 A', '납작해진 다음 A'],
  'X or B': ['X oder B', 'X ou B', 'X o B', 'X ou B', 'X o B', 'X lub B', 'X или B', 'X か B', 'X 或 B', 'X 또는 B'],
  'Push up while you throw': ['Beim Werfen nach oben drücken', 'Pousser vers le haut en lançant', 'Empuja hacia arriba al lanzar', 'Empurre para cima ao jogar', 'Spingi in su mentre lanci', 'Pchnij w górę przy rzucie', 'Вверх при броске', '投げるときに上を入力', '扔的时候向上推', '던질 때 위로 밀기'],
  'Y or a shoulder button': ['Y oder eine Schultertaste', 'Y ou un bouton d’épaule', 'Y o un botón superior', 'Y ou um botão de ombro', 'Y o un tasto dorsale', 'Y lub przycisk górny', 'Y или бампер', 'Y か L/R ボタン', 'Y 或肩键', 'Y 또는 숄더 버튼'],
  'Start': ['Start', 'Start', 'Start', 'Start', 'Start', 'Start', 'Start', 'スタート', 'Start 键', '스타트'],
  'Left thumb, slide sideways': ['Linker Daumen, seitwärts schieben', 'Pouce gauche, glisser de côté', 'Pulgar izquierdo, desliza a los lados', 'Polegar esquerdo, deslize para os lados', 'Pollice sinistro, scorri di lato', 'Lewy kciuk, przesuwaj na boki', 'Левый палец, вести вбок', '左の親指を横にすべらせる', '左拇指左右滑动', '왼손 엄지를 옆으로 밀기'],
  'Right thumb, anywhere': ['Rechter Daumen, irgendwo', 'Pouce droit, n’importe où', 'Pulgar derecho, donde sea', 'Polegar direito, em qualquer lugar', 'Pollice destro, ovunque', 'Prawy kciuk, gdziekolwiek', 'Правый палец, где угодно', '右の親指でどこでもタッチ', '右拇指点任意处', '오른손 엄지로 아무 데나'],
  'Pull the left thumb down': ['Linken Daumen nach unten ziehen', 'Tirer le pouce gauche vers le bas', 'Baja el pulgar izquierdo', 'Puxe o polegar esquerdo para baixo', 'Trascina il pollice sinistro in giù', 'Pociągnij lewy kciuk w dół', 'Потянуть левый палец вниз', '左の親指を下に引く', '左拇指向下拉', '왼손 엄지를 아래로 당기기'],
  'The lump with the arc': ['Der Klumpen mit dem Bogen', 'La boule avec l’arc', 'El bulto con el arco', 'O caroço com o arco', 'Il grumo con l’arco', 'Bryłka z łukiem', 'Комок с дугой', '弧のかかれたかたまり', '带弧线的泥团', '곡선이 그려진 덩어리'],
  'Push the left thumb up while you throw': ['Beim Werfen linken Daumen nach oben', 'Pousser le pouce gauche vers le haut en lançant', 'Sube el pulgar izquierdo al lanzar', 'Empurre o polegar esquerdo para cima ao jogar', 'Spingi in su il pollice sinistro mentre lanci', 'Przy rzucie pchnij lewy kciuk w górę', 'При броске левый палец вверх', '投げるときに左の親指を上へ', '扔的时候左拇指向上推', '던질 때 왼손 엄지를 위로'],
  'The lump with the open mouth': ['Der Klumpen mit dem offenen Mund', 'La boule à la bouche ouverte', 'El bulto con la boca abierta', 'O caroço de boca aberta', 'Il grumo con la bocca aperta', 'Bryłka z otwartymi ustami', 'Комок с открытым ртом', '口をあけたかたまり', '张着嘴的泥团', '입을 벌린 덩어리'],
  'The mark in the top corner': ['Das Zeichen oben in der Ecke', 'La marque dans le coin en haut', 'La marca de la esquina superior', 'A marca no canto de cima', 'Il segno nell’angolo in alto', 'Znak w górnym rogu', 'Знак в верхнем углу', '上のすみにある印', '上方角落的标记', '위쪽 구석의 표시'],
  'Building the next place': ['Der nächste Ort wird gebaut', 'Construction du lieu suivant', 'Construyendo el siguiente lugar', 'Construindo o próximo lugar', 'Costruzione del prossimo luogo', 'Budowanie następnego miejsca', 'Строится следующее место', '次の場所を作っています', '正在构建下一处', '다음 장소를 만드는 중'],
  'This needs a browser with WebGL 2.': ['Dafür braucht es einen Browser mit WebGL 2.', 'Il faut un navigateur avec WebGL 2.', 'Hace falta un navegador con WebGL 2.', 'É preciso um navegador com WebGL 2.', 'Serve un browser con WebGL 2.', 'Potrzebna jest przeglądarka z WebGL 2.', 'Нужен браузер с WebGL 2.', 'WebGL 2 に対応したブラウザーが必要です。', '需要支持 WebGL 2 的浏览器。', 'WebGL 2를 지원하는 브라우저가 필요합니다.'],
  'Start from the canyon': ['Im Canyon beginnen', 'Repartir du canyon', 'Empezar desde el cañón', 'Começar do cânion', 'Ricomincia dal canyon', 'Zacznij od kanionu', 'Начать с каньона', '谷から始める', '从峡谷开始', '협곡에서 시작'],
  'Reload': ['Neu laden', 'Recharger', 'Recargar', 'Recarregar', 'Ricarica', 'Wczytaj ponownie', 'Перезагрузить', '読み込み直す', '重新加载', '다시 불러오기'],
  'The picture was lost. It may come back by itself.': ['Das Bild ist weg. Vielleicht kommt es von selbst wieder.', 'L’image a disparu. Elle reviendra peut-être toute seule.', 'Se perdió la imagen. Puede que vuelva sola.', 'A imagem sumiu. Talvez volte sozinha.', 'L’immagine è sparita. Forse torna da sola.', 'Obraz zniknął. Może wróci sam.', 'Картинка пропала. Возможно, она вернётся сама.', '画面が消えました。自然に戻ることもあります。', '画面丢失了，也许会自己恢复。', '화면이 사라졌습니다. 저절로 돌아올 수도 있습니다.'],
  'The next place could not be built. Reload, and you start right at its door.': ['Der nächste Ort konnte nicht gebaut werden. Neu laden, dann geht es direkt vor seiner Tür weiter.', 'Le lieu suivant n’a pas pu être construit. Rechargez : vous repartirez juste devant sa porte.', 'No se pudo construir el siguiente lugar. Recarga y empezarás justo en su puerta.', 'Não deu para construir o próximo lugar. Recarregue e você começa bem na porta dele.', 'Non è stato possibile costruire il prossimo luogo. Ricarica e riparti proprio dalla sua porta.', 'Nie udało się zbudować następnego miejsca. Wczytaj ponownie, a zaczniesz tuż przy jego drzwiach.', 'Не удалось построить следующее место. Перезагрузите, и вы начнёте прямо у его двери.', '次の場所を作れませんでした。読み込み直すと、その入り口から始まります。', '下一处没能建好。重新加载后，会从它的门口开始。', '다음 장소를 만들지 못했습니다. 다시 불러오면 바로 그 입구에서 시작합니다.'],
  'Something went wrong while the game was being built.': ['Beim Bauen des Spiels ist etwas schiefgegangen.', 'Un problème est survenu pendant la construction du jeu.', 'Algo salió mal mientras se construía el juego.', 'Algo deu errado enquanto o jogo era construído.', 'Qualcosa è andato storto mentre il gioco veniva costruito.', 'Coś poszło nie tak podczas budowania gry.', 'Что-то пошло не так, пока строилась игра.', 'ゲームの準備中に問題が起きました。', '构建游戏时出了点问题。', '게임을 만드는 중에 문제가 생겼습니다.'],
};

/** What he chose; else what the machine speaks, if we do; else English. */
export function language(): string {
  const wish = settings.lang || globalThis.navigator?.language || 'en';
  const short = wish.slice(0, 2).toLowerCase();
  return LANGUAGES.some(([id]) => id === short) ? short : 'en';
}
export function say(text: string, ...parts: (string | number)[]): string {
  const k = LANGUAGES.findIndex(([id]) => id === language());
  return (WORDS[text]?.[k] || text).replace(/\{(\d)\}/g, (_, n) => String(parts[Number(n)]));
}
