# 立绘生成记录

使用内置 imagegen，开启 `transparent_background`。每位角色对应一张 1536 × 1024 RGBA 表情图，按下列模板替换 `{{person}}`。藤原凑使用初版做一次表情修订。根据透明通道分隔六格，按躯干中心和腰线定位，保留原像素尺寸，去除低于 5/255 的透明底噪点。每张导出为 512 × 576 PNG。角色来源为 `client/src/v3/codex/NineLeads.ts` 的 newDesign 及 `CharacterLore.ts`。构图为半身，下摆处裁切，部分手腕配件在画外。

## Template

Use case: illustration-story. Make ONE high resolution transparent 3:2 landscape visual novel EXPRESSION SPRITE SHEET. Strict regular 3 columns × 2 rows, exactly SIX separate isolated half-body cutouts of THE SAME ORIGINAL ADULT MAN in an invisible grid. Each cell is vertical. Identical design, anatomy, pose, hair, costume, lighting, camera distance across all six. Center each on its cell. Each includes FULL hair, both shoulders and arms down to a straight horizontal cut at waist. Relaxed arms by sides, hands below crop. Torso turned slightly, face almost front. Leave transparent gutters between ALL silhouettes both horizontally and vertically, no touching, no overlap, no cut off heads or elbows. No text or numbers anywhere.
SUBJECT: {{person}}
ART DIRECTION: premium semi-realistic hand-painted narrative romance game portrait, anatomically believable individual adult face, expressive nuanced eyes, refined brushwork in hair, soft painterly edges, real skin grain, subtle pores and creases, tactile textiles. Cool deep navy shadows with warm passport gold rim light from upper right, soft warm neutral key light on face. Charming and human, no airbrushing, no plastic skin, no anime exaggeration, no 3D. Opaque people, clean transparent background, no backdrop, glow, frames, borders, cast shadows, labels, logos, writing or watermarks.
SIX READABLY DIFFERENT facial expressions, in this exact order:
Top left: calm attentive neutral, relaxed brows and closed lips.
Top middle: warm genuine happy smile showing teeth with crinkled eyes.
Top right: BLUSHING visibly red cheeks and ears, shy small smile, eyes glancing aside.
Bottom left: serious and intent, brows drawn down and inward, pressed lips.
Bottom middle: exhausted, BOTH eyes shut, slightly bowed head and slack mouth, tired shadows under eyes.
Bottom right: surprised, raised eyebrows, very wide open eyes and parted lips in a small O.
Use the whole sheet efficiently while retaining transparent space separating every sprite.

## Subjects

Davis, 31, independent documentary film director from New York. Quietly observant, lean and strong, level shoulders. Short tousled dark chestnut hair, pronounced brow ridge, deep-set hazel eyes, clean angular jaw, long rectangular masculine face, subtle dark five o'clock shadow. Deep navy cotton canvas chore jacket with oversize patch pockets and brass snaps over plain warm gray crew T-shirt. An old wide brown leather camera strap and small unbranded black filmmaker camera low at waist, consistent each time.

Noah, 29, Canadian wilderness rescue guide from Vancouver. Powerful thick-set torso, very broad shoulders and thick neck. Warm sun-weathered tan with distinct sun lines, broad square face and rounded chin, gentle blue eyes, straight sturdy nose, windblown short light-brown hair and a close short tawny beard. Deep navy waterproof technical mountain shell with folded hood, ochre-gold seam trim over a pale sandstone zipped fleece liner. Reliable, warm, slow to open up.

Luca, 27, Afro-Brazilian street percussionist from Rio de Janeiro. Agile wiry athletic physique. Warm rich umber brown skin with golden undertones, round luminous large expressive dark eyes, full curved lips, broad soft nose, deep smile creases, heart-shaped face, short dense bouncy black ringlets with longer sideburns, clean shaven. Navy relaxed short-sleeved open-collar camp shirt printed with big muted ochre gold tropical leaves, ivory tank top, fine chain, bracelet. Expressive and generous.

Fujiwara Minato, 30, Japanese Noh performer from Tokyo. Slender very straight back, long elegant neck, long fine oval face, slim nose bridge, narrow elongated dark eyes, straight level fine brows, elegant delicate mouth and tapered chin, light warm olive skin. Smooth black hair neatly side parted tucked behind ears extending down back of nape. Traditional plain ink navy textured Japanese samue wrap jacket, ivory inner cross collar, subtle muted gold woven edging. Clean shaven, reserved, precise emotions.

Han Jae-won, 26, South Korean esports coach and tactical analyst from Seoul. Lean, straight posture, cool pale skin, compact youthful face with flat cheek planes and a distinct short angular jaw, keen upturned monolid eyes, sharply peaked brows. Dyed light ash brown cropped two-block haircut with neat straight textured fringe over forehead. Navy athletic team zip jacket with diagonal gold piping over a light dove gray hooded sweatshirt. Rational, competitive, clean shaven.

Élian, 34, precision watchmaker from Geneva. Trim, formal and composed, long sharply sculpted diamond face, cool piercing gray eyes with stern slanted brows, pronounced high cheekbones, thin lips, subtle nasolabial lines. Immaculately side-parted short dark graphite grey hair, clean shaven. A fitted dark navy tailored blazer with precise peaked lapels over a ribbed charcoal turtleneck, fine gold lapel bar and gold wristwatch at waist. A man of austere precision.

Conor, 28, Dublin Irish folk singer and pub owner. Lanky, slight slouch. A boyish uneven oblong face with smiling green eyes, slightly hooked nose, pale ruddy skin covered in very distinct scattered cinnamon freckles across nose and both cheeks, scruffy untrimmed ginger stubble on chin, cheeks and upper lip. Tousled wavy medium auburn red-brown hair over ears. Cozy deep navy chunky cable-knit cardigan over a worn warm ivory open collar linen shirt. A small gold guitar pick pendant. Wry, nostalgic and unguarded.

Mikkel, 32, Danish minimalist architect from Copenhagen. Very tall and lean, visible angular bone structure, Nordic, broad high forehead, long straight lower jaw and flat chin. Clean shaven, pale skin, delicate low contrast features, slightly wide-set ice blue eyes. Very pale barely visible flaxen eyebrows, extremely short close-cropped pale blond hair, neat hairline, very fine thin round gold wireframe glasses in ALL SIX poses. Monochrome pearl stone rollneck under an oversized structured midnight navy overcoat with broad minimalist lapels. Calm and understated.

Alonso, 30, Spanish flamenco dancer and theatre actor from Barcelona. Athletic narrow waist, sculpted neck, proud upright bearing. A dramatic inverted triangle face, warm bronze olive skin, heavy arched black brows, deep intense brown eyes, high aquiline nose, sharply defined full lips, strong cleft chin. Glossy jet black hair slicked straight back with immaculate sideburns. Fitted midnight navy satin flamenco shirt with open pointed collar, antique gold buttons, slim gold chain, high waisted black trousers. Self-possessed theatrical gaze.

## Minato revision

Use case: identity-preserve. Edit target: this exact 3x2 sprite sheet with six half-body illustrations of Minato, 30-year-old reserved Japanese Noh performer. Make the emotions more restrained in his character. Change the top CENTER big grin to a warm subtle close-lipped smile, corners of mouth lifted slightly, tender gaze, smiling eyes, absolutely no teeth. The bottom left should be serious concentration rather than furious. The bottom middle is exhausted, eyes closed and head slightly bowed, lips nearly closed. Bottom right is quietly surprised with raised brows and mouth only slightly parted. Keep top left calm and top right clear blushing unchanged. Preserve exact same man, natural skin, anatomy, pose, wardrobe, lighting, brush detail, color palette, transparent background alpha, exact same positions and scale and edges, intact hair, fully separated shoulders with transparent gutters. No text, no rings of light, no background or white outline.
