// Standalone offline helper. The site builder inserts the two reviewed file inventories.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { chmod, copyFile, lstat, mkdir, mkdtemp, readFile, readdir, readlink, realpath, rename, rm, rmdir, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const releases = {"0.2.0-alpha.1":{"sha256":"5a9f80fe4bf9d38f6e144cb8c6806169f4bdf259661f05785df7c9ad165efd77","files":{".agents/skills/riemann-classroom/SKILL.md":"ca5039016662886d0f6c980f6d6b45b5699fa375f7f9de87291c24178f885ee5",".gitignore":"a191fcc5e2b1ff806b7ca3787f2b68eb41fba8d3ab8da7c918fe6934965d8a15",".node-version":"f14b4987904bcb5814e4459a057ed4d20f58a633152288a761214dcd28780b56","LICENSE":"cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30","NOTICE":"c09b440dc04bf42e24cb1f2cfaa094b393623d18ecc7228c9a8fe8a4ddf5f596","mcp/README.en.md":"d6b351f3d8d2fd608904e9f6707cc4140e05e37de981b492a4788f2164d17d39","mcp/README.md":"f65a641c5b28f277c9fef98b96fe6d2e0cade8454b3c793c4c398de8d53b02ac","mcp/bridge.mjs":"b63226908d7ca63b8306acf0ef3e53f1c4d18ddbbea90b1fd39a664a8147e668","mcp/film-store.mjs":"89fe62a4fa9fc903d28a5d63ac1e2d89ed7c60bad33319106d4ba17a9f4a8d0c","mcp/server.mjs":"e71db2f0779266e20d95be429d35ef331878c019603b46238a8f7f589d8deade","mcp/tts.mjs":"f4027be597b2f190992f175426e6bcb1b37961765328257d74b6db650acf4e4c","package-lock.json":"5c6115a569cafe90b159ab081b1f9d54ee1249be7cf2d4a770ed1d269f479a5a","package.json":"6007733a7b65c7d3ece989915add68f9db0b75d20c02c64fa1fa562f42817398","presentation/adapters/catalog-resources.mjs":"252032cc392db79a58397232ad2facf8d49a70173661bb45ed7beee676632203","presentation/adapters/common.mjs":"e8962b6eda7ff42cf10c3bd94a8fae8de2ccfb826bc5f62081e57b2a4f1bb46b","presentation/adapters/localization.mjs":"f496fa5eb0cb40514a10c120ba7d0b6691f8c782ed75fa5b4e6ad67d6d39af39","presentation/adapters/research-archives.mjs":"eaa8330703c90f1f11e955e4bcc1152954552cb59d8616ab746a35e57d5dcebc","presentation/adapters/runtime-assets.mjs":"13b04cc78a9348e2e7f6af11118c45b0e673d0ba62fd6ba1c4506ac408d0e1bf","presentation/assets/Three-LICENSE.txt":"852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d","presentation/assets/classroom.glb":"e5b686269869f39bace8ad7c78ca96e6af394513fbaa64cd8e07b4f15a2086b3","presentation/assets/primes.csv":"d5c2232df2b39e084d545fd1073e085666adc79cc3484107bf2f9d8fa5fcdd4d","presentation/assets/three-gltf.min.js":"a878b36bf37c0daf4fdbc71678a51b07c8225be4e3346a18d95681e482fadc70","presentation/assets/zeros-100.csv":"953a8e7517b0015c41ddc808cb3ed409c6569f137182752f7861a6944064c7f1","presentation/catalog.json":"998536b1a5707aeec601a79a408d535bab2c251d80fdf74a493b8a1d8db6fc40","presentation/guides/beginner-start.md":"60358967f43d35c9ffada9020732fb99d286f9d024998eddd9b6ec0b47e45d72","presentation/guides/resource-roadmap.md":"f3c2e7adafba701f0fffd5050aa94023a701bcbd148cb88eabc92e4b93c7f353","presentation/guides/seven-eighths-guide.md":"e1d230fc8be5aa2752b37e3be2a6fa32eaf4d2e640c3a238c72315d0e5691133","presentation/i18n/content.mjs":"1e00044496afe25179ebba70b359cf2806c98114efe8fc958f18ac0b227ecde6","presentation/i18n/en/app.json":"7f7adb4e04a9918cf712d946c820245a352ce377f71616f91a396cd6c3d6f37c","presentation/i18n/en/archives.json":"3bee99615a7e442218e27a89e314565d5b999ea23a9ced5b4224313d4ca1b0df","presentation/i18n/en/books.json":"bd82717e4d46a0684529773d35a2eedc3900120311b4f8401d97879d8fd772e0","presentation/i18n/en/cinema.json":"2b93a2f0cecaa87d656183caf63beda26223faf699b85135fdcdeaafb2d67c46","presentation/i18n/en/common.json":"6b8b50061709d4edad6e22648c197b76baf08ffd0683f64c6136683f57e41b5c","presentation/i18n/en/content.json":"fe207cbac0f76555177bb968bfbdec5e05a88a8b6040a8be7e7a8f15fb37ff48","presentation/i18n/en/dashboard.json":"c6fe086294fdc12ac5d1ee68374877d790d48c00e400fd6f420d98fe893aea33","presentation/i18n/en/explore.json":"0e7ab51dfdc281235eaab9b614a778949d1b788b6ab26416ab3e9fa64ff04272","presentation/i18n/en/guides.json":"704cdc6cec4cf7b5a14f7e0d0742c0935f62219b4848eb31d55bb004d2d2a085","presentation/i18n/en/guides/beginner-start.md":"216a226e1834059b96b3dd61f5541139847ebb54699e8ffdf2d6e0270d4b0ae3","presentation/i18n/en/guides/resource-roadmap.md":"ca6e4822a58639125f122663accfa5ea94782869a957e859039be7593df588f9","presentation/i18n/en/guides/seven-eighths-guide.md":"1bdd5a7a0dc3d73b87e068469380a9d83de14c7c22437b97ce0f30c3eff2d1a4","presentation/i18n/en/reader.json":"372ea8577a94cdda380ada16fd7dddfad7a011b48ae5728e6307573e93abe615","presentation/i18n/en/room.json":"16d63f608f259acb36ee2ff8655a8b883c19e4c7c1236a5b03de4844f1465cce","presentation/i18n/en/shell.json":"e7f01767c8fc66126fa4f3e1c1aa97c855a447b6bd60a3dd281e6f5ffe2dafba","presentation/i18n/en/story.json":"86f45d9a7a3453f8f80e3726d33993a5a2d2ed20fc7bba0bc4413781f74a24ce","presentation/i18n/en/tools.json":"2bb85f0d8e2c1aeaeb9c3829caac0e90ccb7546dc4f3159803dc50ecc663d06d","presentation/i18n/en/world.json":"84b121bae6486570a062e5c1f2c831f6ceb363b2c84cd5258e6939a5f815ff35","presentation/i18n/layout.css":"b109b5dc904e8cd8a771cfbc5fcde220a8e64941f4d721b90889719f030bb5bc","presentation/i18n/locale.cjs":"f97f72e472f2b92a2bc63884d53a331e9da37e1513da4cea051f78721bc6e02e","presentation/i18n/narration.json":"f9234cb075e44f72252c7c9b23432b1349bca4e29783a51fa6e79f24c6055750","presentation/i18n/runtime.js":"34ddeec82b5571fd5f4656532c17404fd617733355f2fd01e5b8128851df33bd","presentation/i18n/zh-CN/app.json":"0f1f548f4673e817b274ad37994d36552e239a20a893fb0e973009849b1d5dbb","presentation/i18n/zh-CN/archives.json":"6f061bfb80fa6caf35705b906ba92f6e3aa6d720ff46b276a6f03c408362a00a","presentation/i18n/zh-CN/books.json":"43c2449035717592308772259183079c72b4affc44fc37da944964d424e04906","presentation/i18n/zh-CN/cinema.json":"dac00b2e5b7cd32d8a71cab13d68ed816773ad0d4c9e83badd5fb65d2b5c943c","presentation/i18n/zh-CN/common.json":"48af0732ae7d7e4fdf51ef2d214067796c375c5c476abf977a986087ffeeac6a","presentation/i18n/zh-CN/content.json":"3961a121937a10b7d4b71c03d2dbcedf4c0a21b22dbc498453ff94980568f76a","presentation/i18n/zh-CN/dashboard.json":"e6b18e23b32bb01cbb78340450664f66788dfa9d93ff31182fa0925482d45525","presentation/i18n/zh-CN/explore.json":"1db0f06bcb92067af8803e1502b07da252bd914a5a1b0917306cdb8693585ef9","presentation/i18n/zh-CN/reader.json":"67ecb48de2c67b8924680e5ed1f8fa966377f16e0b188d10d8928c438211fa1e","presentation/i18n/zh-CN/room.json":"398dbc074ebe761684adc0b07644198af0e83e9256538eaa792afeeb8443a60b","presentation/i18n/zh-CN/shell.json":"e4da748ba6a6d19c773c9d291a908b518bfa3a5c6da744801dfc1a47023a53e1","presentation/i18n/zh-CN/story.json":"d469b9d3874fe1d72ea4c6ebf73d1dda69bdfc68713bf6732d5baafd0180b96d","presentation/i18n/zh-CN/tools.json":"db597ac0f6af4c44461556b04f8f2aa0affb4aa7d1761a359768b3f829c5aaf0","presentation/i18n/zh-CN/world.json":"8c2b770c6ad561a71d509bc003a45eaf6baec72ab844a9d07d6d836963ddec14","presentation/research/archives.json":"3174514b37095bfcd4b458eed578b11143a8d91f73d3a8b9a0459133044a7603","presentation/shelf.json":"d1f7768f29d2b298dca1988ee41d776069c4ade47a3bdfc81a8a6caa67822056","presentation/unified/app.js":"68fcc8ebcf1dcda76d7a089a887210d6291dd5f6e77c5120c71c92244446667f","presentation/unified/book-reader.js":"162abf9cdb228bc93dc33164c580ab7b2b485f8d73b0429223610062ce936835","presentation/unified/critical-line.js":"5db71955646595fa9b16764d73c787b967b02023bcd36b8ac6ba99a196aa646c","presentation/unified/explorable.js":"5272464c49eff1a5d4c11fb00d69c38543a0b56875f50c93c8cc2c26f334ba9f","presentation/unified/host-bridge.js":"5028a4dd1f8d791c028729b259e503284ff0386f377b87f208d2868c2d7d627c","presentation/unified/page.html":"9452bc3a8d588a7b2a88db1a9cea8d131e28e495ec248d4ea1146112e67821e7","presentation/unified/place-state.js":"ba2d0285b0382e29fc1c258d7ca2f79bd387ab9a6adcec1e2a03085cbf3aeabc","presentation/unified/research-archives.js":"31a7cc9a6342e081075375ad6548c53b26f27a679c16b248232e121004804081","presentation/unified/research-dossier.js":"7713be1b9468ed3dfa2a5a91508d7509d1ea6b21e9bbd09defd31131c0bf96ff","presentation/unified/research-media.js":"b90bcce83b85aeb4aebd2a51d1a7fd9fcc3f8764c44c93fff9940dd1638e3716","presentation/unified/research-room.css":"0f03bed54f1728a4bf3f0bbb2de019dfa142ea34f1495cc2964a36e39a62ca60","presentation/unified/research-room.js":"dd047dda9f7a61d297f0d7d4a6f6a8d14f7548380518ffb77b517c3cef9927b2","presentation/unified/research-tools.js":"413b2dffb70f774d3c87e6ba20333611703f540d7ab58fe2234c023059ce153a","presentation/unified/research-update.js":"74a650280ec6ef8cadd3e8743c1bbbda69ef93fb1ae70112f261876e11ef7eef","presentation/unified/room-window.js":"fbbbe0c2fa840958a1dc2c494c61b6ce1b108447290a72e5913222fc75bb88aa","presentation/unified/scene.js":"11038ffe55852ad7ec35727357c9bb94a80b039a46b0818b39c39074f06cffaf","presentation/unified/stage-fx.js":"ec23b0783b91584074be9ee026ae7fa7f33d877145c423a09503aa0407be975c","presentation/unified/story.css":"e437877c122c9bc10b23538e9429802469ab3b39c5d41dc281ac0988828d48ee","presentation/unified/story.js":"490869f38939b41f4438a7be7d3812c3f4e31e0ff10d5d9eaec80dbd53c86932","presentation/unified/world-cast.js":"abb2ba712f51e77cb12542e13a6df855b2f3c2fdb90f767180de4418568fd628","presentation/unified/world-notes.js":"21e66c71a22c88636695be589ac2bc0321aca0a23e83ee28b6f3760af031cc9b","presentation/unified/world-places.js":"85bc63fefdb5445c2c2ed192ecb1ef09350b2af32131125388cd8b02705e2c58","presentation/unified/world-stage.js":"b4365f07f2c1ef91ec7022964851748b8b412e8dbf000c9ef09432eb753cd054","presentation/unified/world-story.js":"9fadde46bc5035c915e44c334365ca0ed4717894700125bff35f847939d3687e","research/starters/README.en.md":"8fba7c3ba891e7d85ebcb7fb7cc8d251b9b380604287017ca51ddcab6b8b50b4","research/starters/README.md":"0d582c74985048c50be1afbc1ce792528f60191a254dd00473389283cfb31933","research/starters/classroom_locale.py":"a148e2cbf2b783440d86548e247fa12b562c97a232ae342d623716483e61c477","research/starters/explore_critical_strip_map.py":"6715c13499e93b75625c68f08b1d2d797da48b8bebf3830e00207f62c10bc649","research/starters/explore_prime_waves.py":"06b76fe684e36a33342875ba9eafd261a5d84d8ba98bb27e93f459f39d1e368c","research/starters/zero_calculator.py":"6249106bd04e7aa28d91485dd08676e1abef8a7eb1ab415b15fde27dcdac2acd","research/starters/zero_spacing.py":"54a2ce5e1ef2ee9e97fc19399a79fa72ede094992fe4330bd21cc6ddcab66391","research/starters/zeta_value.py":"cff0c3d5812c64e2d3d2e8c078bef75507ae01aa32ff77450f31e831d03efa5d","scripts/build-unified-presentation.mjs":"1cbac77527495e90507699354f1727807d4c713cd55e95f94d5af8fd91314eb8","scripts/classroom-cli.mjs":"2378a66eb19c5824f52739cbedd3c9ca3d23082e9d3a9be93191a370ce9a0ec2","scripts/lib/common.mjs":"c5678c845c44f5636c9a49130e3fe450d40d8c5ec45cbc0e622ffbc83e94f76e","scripts/lib/project.mjs":"0cef29a59736f9b1ebf8a94857f2f22c7ff079635ab4dc4a0181ee76bce50f15","scripts/local-presentation.mjs":"82a356bb54fa10732c3a06a6d3c8106e588b2e6614dfef286b3b45d3339bce98","scripts/render-storyboard.mjs":"32056eb4b6b628bfacb5116f45208f741f405a81e9ffea1f903a600041d63e81","scripts/status.mjs":"49302e8d61e2c7ae05975a33aa26417cd9ae1d51dd873d30d74ae402ecca7476","scripts/update-research.mjs":"642e9b0820ccc3c56ce68d75b29dd7301de4a01e50b10438ead0f9e1608b2f75"}},"0.2.0-alpha.2":{"sha256":"fb3ef81bae0ebefce57392e2179946d24b9d5c70e11c31f29452b6a369479efc","files":{".agents/skills/riemann-classroom/SKILL.md":"ca5039016662886d0f6c980f6d6b45b5699fa375f7f9de87291c24178f885ee5",".gitignore":"a191fcc5e2b1ff806b7ca3787f2b68eb41fba8d3ab8da7c918fe6934965d8a15",".node-version":"f14b4987904bcb5814e4459a057ed4d20f58a633152288a761214dcd28780b56","LICENSE":"cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30","NOTICE":"c09b440dc04bf42e24cb1f2cfaa094b393623d18ecc7228c9a8fe8a4ddf5f596","README.md":"e681c16aebd2284718cb788814c251513f39655029c9418b5cb41db43fcbec9e","mcp/README.en.md":"8141ca3553bccab0750472878bc80249c6e357b8574a6bdc5c3d28280c003f72","mcp/README.md":"7015ff4f37d146d1e6d0e4f7b4b31c7a3bca5941ed15163f003f424633d2fc01","mcp/bridge.mjs":"b63226908d7ca63b8306acf0ef3e53f1c4d18ddbbea90b1fd39a664a8147e668","mcp/film-store.mjs":"89fe62a4fa9fc903d28a5d63ac1e2d89ed7c60bad33319106d4ba17a9f4a8d0c","mcp/server.mjs":"c240ec322c40bdf0b9c9736746282e3cd561f18565fc63b092a8ebab613d2c24","mcp/tts.mjs":"f4027be597b2f190992f175426e6bcb1b37961765328257d74b6db650acf4e4c","package-lock.json":"3bdbf9d9ea3ad3e7044798db9f56f75b14c7d55279de9cec642fe1270cba3f78","package.json":"4fdd0105ce50da8db79d63fb3645e477a270f5360ba036de96fef23a252cddd0","presentation.html":"670674b08f97fcb8d551716f085a557167040b1bfcd88df8022ed494aa5d2d42","presentation/adapters/catalog-resources.mjs":"252032cc392db79a58397232ad2facf8d49a70173661bb45ed7beee676632203","presentation/adapters/common.mjs":"e8962b6eda7ff42cf10c3bd94a8fae8de2ccfb826bc5f62081e57b2a4f1bb46b","presentation/adapters/localization.mjs":"f496fa5eb0cb40514a10c120ba7d0b6691f8c782ed75fa5b4e6ad67d6d39af39","presentation/adapters/research-archives.mjs":"eaa8330703c90f1f11e955e4bcc1152954552cb59d8616ab746a35e57d5dcebc","presentation/adapters/runtime-assets.mjs":"13b04cc78a9348e2e7f6af11118c45b0e673d0ba62fd6ba1c4506ac408d0e1bf","presentation/assets/Three-LICENSE.txt":"852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d","presentation/assets/classroom.glb":"e5b686269869f39bace8ad7c78ca96e6af394513fbaa64cd8e07b4f15a2086b3","presentation/assets/primes.csv":"d5c2232df2b39e084d545fd1073e085666adc79cc3484107bf2f9d8fa5fcdd4d","presentation/assets/three-gltf.min.js":"a878b36bf37c0daf4fdbc71678a51b07c8225be4e3346a18d95681e482fadc70","presentation/assets/zeros-100.csv":"953a8e7517b0015c41ddc808cb3ed409c6569f137182752f7861a6944064c7f1","presentation/catalog.json":"eb6622f5a7f696b8bc0a2066cdb167f6c355f3c97f416e2f7fdab36a7c3763db","presentation/guides/beginner-start.md":"a5750f956c5016e86702afee0671c223c9f278c656c93fda305181c776fa6749","presentation/guides/resource-roadmap.md":"bd14d6a733cc814993abe0da8ccd7f581f8d3201a0a8a987fdfc7eb302566c1c","presentation/guides/seven-eighths-guide.md":"fb185c99103b05fbafe268e1a6382b7842c12d08bb51ade5d91872133eee8ebe","presentation/i18n/content.mjs":"1e00044496afe25179ebba70b359cf2806c98114efe8fc958f18ac0b227ecde6","presentation/i18n/en/app.json":"bf3e25744ba683deff5b5cab582031423464172b01b14db709bc76e4c5539ae4","presentation/i18n/en/archives.json":"3bee99615a7e442218e27a89e314565d5b999ea23a9ced5b4224313d4ca1b0df","presentation/i18n/en/books.json":"bd82717e4d46a0684529773d35a2eedc3900120311b4f8401d97879d8fd772e0","presentation/i18n/en/cinema.json":"2b93a2f0cecaa87d656183caf63beda26223faf699b85135fdcdeaafb2d67c46","presentation/i18n/en/common.json":"6b8b50061709d4edad6e22648c197b76baf08ffd0683f64c6136683f57e41b5c","presentation/i18n/en/content.json":"32b2f36ec8efbabae63052822b60228f17ee6cacce92645e6d1553722e120bb3","presentation/i18n/en/dashboard.json":"c6fe086294fdc12ac5d1ee68374877d790d48c00e400fd6f420d98fe893aea33","presentation/i18n/en/explore.json":"0e7ab51dfdc281235eaab9b614a778949d1b788b6ab26416ab3e9fa64ff04272","presentation/i18n/en/guides.json":"a5de10b1164aacafd00447254313cff9aef47c2cb5ac7ce99672d9d377e64a5b","presentation/i18n/en/guides/beginner-start.md":"216a226e1834059b96b3dd61f5541139847ebb54699e8ffdf2d6e0270d4b0ae3","presentation/i18n/en/guides/resource-roadmap.md":"ca6e4822a58639125f122663accfa5ea94782869a957e859039be7593df588f9","presentation/i18n/en/guides/seven-eighths-guide.md":"1bdd5a7a0dc3d73b87e068469380a9d83de14c7c22437b97ce0f30c3eff2d1a4","presentation/i18n/en/reader.json":"372ea8577a94cdda380ada16fd7dddfad7a011b48ae5728e6307573e93abe615","presentation/i18n/en/room.json":"16d63f608f259acb36ee2ff8655a8b883c19e4c7c1236a5b03de4844f1465cce","presentation/i18n/en/shell.json":"5eed53283fe39b0f945ad56e87e7f23e8ff826899e617a8271c49c8e014f3a37","presentation/i18n/en/story.json":"bcfa7dd3d380601dbb39980432b38710c785b90bb44f1c70c01eccf0c7ae1286","presentation/i18n/en/tools.json":"2bb85f0d8e2c1aeaeb9c3829caac0e90ccb7546dc4f3159803dc50ecc663d06d","presentation/i18n/en/world.json":"84b121bae6486570a062e5c1f2c831f6ceb363b2c84cd5258e6939a5f815ff35","presentation/i18n/layout.css":"bf36cca0d81fc737aa9ab6280ab4a9cd6984e9190cc950d4bb3f90d9d8424f80","presentation/i18n/locale.cjs":"e2e5dba2c101d449734e92c02cd8cd692bdb96914e66d963ed7146feb76906b2","presentation/i18n/narration.json":"ecf4d2e4a06914c7e15d89f7e2c37eff190a5b53958cf9c858b1ba0b849353f7","presentation/i18n/runtime.js":"34ddeec82b5571fd5f4656532c17404fd617733355f2fd01e5b8128851df33bd","presentation/i18n/zh-CN/app.json":"d1360c98c09296d7161a80b66c372eb38489504966872a2f62a8f9393bb2097f","presentation/i18n/zh-CN/archives.json":"6f061bfb80fa6caf35705b906ba92f6e3aa6d720ff46b276a6f03c408362a00a","presentation/i18n/zh-CN/books.json":"e4cb757ff17045044cd64f8f83bafa3adb07231906ba35fc2a6cd4745b401561","presentation/i18n/zh-CN/cinema.json":"b1f3b58382afad8372173d841f4215d354e1c787b213297aca009e9543b70241","presentation/i18n/zh-CN/common.json":"48af0732ae7d7e4fdf51ef2d214067796c375c5c476abf977a986087ffeeac6a","presentation/i18n/zh-CN/content.json":"8d9e12ada2d226728e392b26c1229ef42c21e12f53782493100ad20eada1afcb","presentation/i18n/zh-CN/dashboard.json":"0d3be01894a1d98ba08bfbdc1fbaca88103b5a16695272e453f1368b06028bf0","presentation/i18n/zh-CN/explore.json":"d4ec0103d7167e90e2e24d9f896dfdad581291fe6df283300ca408bebad097da","presentation/i18n/zh-CN/reader.json":"779420912eb56e6087579ee584f87e240ae71e97cba73572a77731f31181264f","presentation/i18n/zh-CN/room.json":"cdc0ff0b844604850a32f5651059f9b2194b2e88057aea58ef2786752cb0ed6f","presentation/i18n/zh-CN/shell.json":"4e2fac253df5843b470d4842326f86437c966fda68d6ba231856e9bb53ccc891","presentation/i18n/zh-CN/story.json":"65daf844e844185160126b5a30b4b56ded60232749558546aa2dac0bb9664dd0","presentation/i18n/zh-CN/tools.json":"1070302176879164c20885e87b9860002ae0df4ebbfec650e6296b29a7a3c04a","presentation/i18n/zh-CN/world.json":"8c09d62ecbfa7c73f966c3ea3c77d2e93ee014c1f947fa052d1d3c2765fef3c3","presentation/research/archives.json":"3174514b37095bfcd4b458eed578b11143a8d91f73d3a8b9a0459133044a7603","presentation/shelf.json":"d1f7768f29d2b298dca1988ee41d776069c4ade47a3bdfc81a8a6caa67822056","presentation/unified/app.js":"a4e99e4f041e4e3a8c9f1a28965a15d73f6976ea5c856fc1d165d63d28290a80","presentation/unified/book-reader.js":"0ca2ef7aecfcbe40d4066141f50e6bd19e79846de0814e09a71ee2045a1ba876","presentation/unified/critical-line.js":"734e503706d859d1caefa31d40a73ad0c9f5a88e546b83cb97831d36986ee80c","presentation/unified/explorable.js":"5272464c49eff1a5d4c11fb00d69c38543a0b56875f50c93c8cc2c26f334ba9f","presentation/unified/host-bridge.js":"5028a4dd1f8d791c028729b259e503284ff0386f377b87f208d2868c2d7d627c","presentation/unified/page.html":"68d4de1ffce9068405e1984b1f12d508ce7a2018149185ac35dfc9c900de0652","presentation/unified/place-state.js":"ba2d0285b0382e29fc1c258d7ca2f79bd387ab9a6adcec1e2a03085cbf3aeabc","presentation/unified/research-archives.js":"31a7cc9a6342e081075375ad6548c53b26f27a679c16b248232e121004804081","presentation/unified/research-dossier.js":"7713be1b9468ed3dfa2a5a91508d7509d1ea6b21e9bbd09defd31131c0bf96ff","presentation/unified/research-media.js":"b90bcce83b85aeb4aebd2a51d1a7fd9fcc3f8764c44c93fff9940dd1638e3716","presentation/unified/research-room.css":"0f03bed54f1728a4bf3f0bbb2de019dfa142ea34f1495cc2964a36e39a62ca60","presentation/unified/research-room.js":"cc5a2c8bf9df274390203fc0e5b884669b7a41cc5c75d4a1f82b00088f741d43","presentation/unified/research-tools.js":"413b2dffb70f774d3c87e6ba20333611703f540d7ab58fe2234c023059ce153a","presentation/unified/research-update.js":"74a650280ec6ef8cadd3e8743c1bbbda69ef93fb1ae70112f261876e11ef7eef","presentation/unified/room-window.js":"fbbbe0c2fa840958a1dc2c494c61b6ce1b108447290a72e5913222fc75bb88aa","presentation/unified/scene.js":"dafebce0b7d34c8c5c9dca6b51403ee608c9b28fbee22b1adfe14dfc48356163","presentation/unified/stage-fx.js":"ec23b0783b91584074be9ee026ae7fa7f33d877145c423a09503aa0407be975c","presentation/unified/story.css":"a34cfd3d1f25f0d0c0688986cfb30fb392ab626db35f6732dd8a19ed3cb55d87","presentation/unified/story.js":"490869f38939b41f4438a7be7d3812c3f4e31e0ff10d5d9eaec80dbd53c86932","presentation/unified/world-cast.js":"b9a3397ad0137bfafda7e1dd5515d5a82fd898a504a605bd87f6eabb83abebdd","presentation/unified/world-notes.js":"21e66c71a22c88636695be589ac2bc0321aca0a23e83ee28b6f3760af031cc9b","presentation/unified/world-places.js":"85bc63fefdb5445c2c2ed192ecb1ef09350b2af32131125388cd8b02705e2c58","presentation/unified/world-stage.js":"9084b73dfad27f5fd8f0f3198e8195477c8283afa4b7de3239fb36412b452fcf","presentation/unified/world-story.js":"20936e971d6e99b079c77f97610c463515e08c833db7b633a18a1e5accb56664","research/starters/README.en.md":"c4c99c82be0e6664eec7b1d3e217781e083f266e4431747970ca5d1fe0cf0c69","research/starters/README.md":"38fbdaf6aa0973d8d60e69e0957056999a8aeb1d9ddbbe8a74fec1763e257290","research/starters/classroom_locale.py":"a148e2cbf2b783440d86548e247fa12b562c97a232ae342d623716483e61c477","research/starters/explore_critical_strip_map.py":"6715c13499e93b75625c68f08b1d2d797da48b8bebf3830e00207f62c10bc649","research/starters/explore_prime_waves.py":"06b76fe684e36a33342875ba9eafd261a5d84d8ba98bb27e93f459f39d1e368c","research/starters/zero_calculator.py":"6249106bd04e7aa28d91485dd08676e1abef8a7eb1ab415b15fde27dcdac2acd","research/starters/zero_spacing.py":"54a2ce5e1ef2ee9e97fc19399a79fa72ede094992fe4330bd21cc6ddcab66391","research/starters/zeta_value.py":"cff0c3d5812c64e2d3d2e8c078bef75507ae01aa32ff77450f31e831d03efa5d","scripts/build-unified-presentation.mjs":"a9024d269b2259e612f31c70a0b3e94bae66cbce09f344b7cd9573bfe0fcf22e","scripts/classroom-cli.mjs":"2378a66eb19c5824f52739cbedd3c9ca3d23082e9d3a9be93191a370ce9a0ec2","scripts/lib/common.mjs":"e99bfb0e756d23c8e45d2a3fb4e20108f6f0dab52f12303ab0f5249405efcd79","scripts/local-presentation.mjs":"82a356bb54fa10732c3a06a6d3c8106e588b2e6614dfef286b3b45d3339bce98","scripts/render-storyboard.mjs":"090d0ba850abdf299a19a494334dffc077ff0b1172ffb06b94eb7a839f72bd87","scripts/status.mjs":"f97a2492aa7d063a183b46a894f716bd8e57151a3a21fed619f0d28f4e1041b4","scripts/update-research.mjs":"642e9b0820ccc3c56ce68d75b29dd7301de4a01e50b10438ead0f9e1608b2f75"}}};
const before = '0.2.0-alpha.1', latest = '0.2.0-alpha.2';
const buildFiles = new Set(['presentation.html', 'build-record.json', 'content-coverage.json'].map(f => '.local/build/' + f));
const info = file => lstat(file).catch(e => { if (e.code !== 'ENOENT') throw e; });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function digest(path) {
  const sum = createHash('sha256');
  for await (const chunk of createReadStream(path)) sum.update(chunk);
  return sum.digest('hex');
}
class Stop extends Error {}
function requireThat(condition, message) {
  if (!condition) throw new Stop(message);
}
async function directory(input) {
  requireThat(input && isAbsolute(input) && (await info(resolve(input)))?.isDirectory(),
    'Use an absolute path to an existing installation directory, without a symlink.');
  const dir = await realpath(input);
  requireThat(dirname(dir) !== dir && dir !== homedir() && !await info(join(dir, '.git')),
    'Select an unpacked classroom, not a home directory, drive or Git checkout.');
  return dir;
}

// Only the exact distributed files are replaceable. Never follow a managed link.
async function verifyProgram(dir, version) {
  const dirs = new Set();
  for (const [path, expected] of Object.entries(releases[version].files)) {
    let parent = dir;
    for (const part of path.split('/').slice(0, -1)) {
      parent = join(parent, part);
      if (dirs.has(parent)) continue;
      requireThat((await info(parent))?.isDirectory(), 'Missing or linked program directory for ' + path);
      dirs.add(parent);
    }
    const file = join(dir, path);
    requireThat((await info(file))?.isFile() && await digest(file) === expected,
      'Missing, linked or modified program file: ' + path + '. Preserve this installation for manual review.');
  }
}
async function identify(dir) {
  const pkg = join(dir, 'package.json');
  requireThat((await info(pkg))?.isFile(), 'No installed package.json found.');
  const { name, version } = JSON.parse(await readFile(pkg, 'utf8'));
  requireThat(name === 'riemann-hypothesis-science' && [before, latest].includes(version),
    'Unsupported installation. This helper only upgrades the official 0.2.0-alpha.1 package to 0.2.0-alpha.2.');
  await verifyProgram(dir, version);
  if (version === before) {
    for (const file of ['README.md', 'presentation.html']) {
      requireThat(!await info(join(dir, file)), 'A personal file collides with the new release: ' + file);
    }
  }
  return version;
}

// Refuse to replace anything that merely happens to have a preview output's name.
async function checkPreview(root) {
  for (const path of ['.local', '.local/build']) {
    const st = await info(join(root, path));
    if (!st) return;
    requireThat(st.isDirectory(), 'Review linked or non-directory preview storage.');
  }
  const record = join(root, '.local/build/build-record.json');
  const present = await info(record);
  if (!present) {
    for (const path of buildFiles) requireThat(!await info(join(root, path)), 'Unidentified preview files. Preserve them for review.');
    return;
  }
  requireThat(present.isFile(), 'Review linked preview records.');
  const build = JSON.parse(await readFile(record, 'utf8'));
  requireThat(build.kind === 'unified-research-presentation-build', 'Unrecognized preview record.');
  for (const path of ['presentation.html', 'content-coverage.json']) {
    const file = join(root, '.local/build', path);
    const st = await info(file);
    if (st) requireThat(st.isFile() && await digest(file) === build.outputs.find(o => o.path === path)?.sha256,
      'Modified preview output. Preserve local changes before upgrading.');
  }
}

// Preserve all additional files, including hidden ones. Only three generated preview outputs are rebuilt.
async function personalTree(root, version, copyTo) {
  const program = releases[version].files;
  const records = [];
  async function visit(parent) {
    for (const item of (await readdir(join(root, parent))).sort()) {
      const path = parent ? parent + '/' + item : item;
      if (Object.hasOwn(program, path)) continue;
      const file = join(root, path), st = await lstat(file);
      const dest = copyTo && join(copyTo, path);
      if (buildFiles.has(path)) {
        requireThat(st.isFile(), 'Unexpected link or directory in the generated preview.');
        continue;
      }
      if (st.isDirectory()) {
        if (dest) {
          if (!await info(dest)) await mkdir(dest, {mode: 0o700});
          else requireThat((await lstat(dest)).isDirectory(), 'User directory conflicts with a program file.');
        }
        await visit(path);
        if (dest) await chmod(dest, st.mode & 0o777);
        continue;
      }
      if (dest) requireThat(!await info(dest), 'An added file collides with the new release. Nothing was overwritten.');
      if (st.isSymbolicLink() && /^(?:\.venv|\.local\/research-venv|node_modules)\//.test(path)) {
        const link = await readlink(file);
        records.push([path, 'link', link]);
        if (dest) await symlink(link, dest);
        continue;
      }
      requireThat(st.isFile(), 'Unsupported link or special file. Review the installation before upgrading.');
      records.push([path, 'file', await digest(file)]);
      if (dest) await copyFile(file, dest);
    }
  }
  await visit('');
  return { count: records.length, digest: hash(JSON.stringify(records)) };
}

async function reserve(port) {
  requireThat(Number.isInteger(port) && port > 0 && port <= 65535, 'Specify the previous preview port with --port.');
  const server = createServer(socket => socket.destroy());
  await new Promise((ok, fail) => {
    server.once('error', () => fail(new Stop('Original port unavailable. Stop only the identified classroom preview and retry.')));
    server.listen({ host: '127.0.0.1', port, exclusive: true }, ok);
  });
  return server;
}
async function prepare(stage, to, args) {
  if (to === latest) {
    requireThat(args.archive && isAbsolute(args.archive) && (await info(args.archive))?.isFile(),
      'Supply the verified download with --archive and its absolute path.');
    const bytes = await readFile(args.archive);
    requireThat(hash(bytes) === releases[latest].sha256, 'Archive SHA-256 mismatch. Do not extract it.');
    execFileSync('tar', ['-xzf', '-', '-C', stage], { input: bytes, stdio: ['pipe','ignore','pipe'] });
  } else {
    // Restore only original program files. Data comes from the active installation, not the old snapshot.
    const backup = await directory(args.backup);
    await verifyProgram(backup, to);
    for (const path of Object.keys(releases[to].files)) {
      await mkdir(dirname(join(stage, path)), {recursive:true});
      await copyFile(join(backup, path), join(stage, path));
    }
  }
  await verifyProgram(stage, to);
  // Validate and build in the clean staging tree, before introducing any local settings or content.
  const run = (...args) => execFileSync(process.execPath, args, { cwd: stage, stdio: 'pipe', timeout: 60000 });
  const status = JSON.parse(run('scripts/status.mjs', '--validate'));
  requireThat(status.version === to && status.status === 'passed', 'Staged classroom validation failed.');
  run('scripts/local-presentation.mjs');
  const build = JSON.parse(await readFile(join(stage, '.local/build/build-record.json'), 'utf8'));
  requireThat(build.project.version === to, 'Incorrect preview version.');
}

async function change(dir, from, to, args) {
  const parent = dirname(dir);
  const cwd = await realpath(process.cwd());
  requireThat(cwd !== dir && !cwd.startsWith(dir + sep), 'Run this helper from outside the installation.');
  const lock = join(parent, '.' + dir.split(sep).at(-1) + '.upgrade-lock');
  await mkdir(lock, { mode: 0o700 }).catch(e => {
    if (e.code !== 'EEXIST') throw e;
    throw new Stop('Upgrade running or interrupted. Review the lock and recovery.json at ' + lock);
  });
  const journal = join(lock, 'recovery.json');
  let work, saved = false, recovery = false;
  try {
    work = await mkdtemp(join(parent, '.classroom-upgrade-'));
    const stage = join(work, 'next'), backup = join(work, 'previous');
    await mkdir(stage);
    await prepare(stage, to, args);
    const original = await personalTree(dir, from, stage);
    const copy = await personalTree(stage, to);
    requireThat(original.digest === copy.digest, 'Copied user data did not match. The installation is unchanged.');
    await verifyProgram(stage, to);
    await verifyProgram(dir, from);
    await checkPreview(dir);
    await chmod(stage, (await lstat(dir)).mode & 0o777);
    await writeFile(journal, JSON.stringify({ dir, backup, stage, from, to }),
      { flag: 'wx', mode: 0o600, flush: true });
    await rename(dir, backup);
    saved = true;
    try {
      requireThat((await personalTree(backup, from)).digest === copy.digest, 'The data changed during staging. Retry with all writers stopped.');
      await rename(stage, dir);
    } catch (e) {
      try { await rename(backup, dir); saved = false; }
      catch { recovery = true; throw new Stop('Recovery required. Original installation retained at ' + backup); }
      throw e;
    }
    return { status: to === latest ? 'upgraded' : 'rolled-back', from, version: to, backup,
      preservedFiles: copy.count, port: Number(args.port) };
  } finally {
    if (work && !saved) await rm(work, { recursive: true, force: true });
    if (!recovery) {
      await rm(journal, {force:true});
      await rmdir(lock);
    }
  }
}
async function main() {
  const { positionals, values } = parseArgs({ allowPositionals:true,
    options: Object.fromEntries(['dir','archive','backup','port'].map(k=>[k,{type:'string'}])) });
  const [command] = positionals;
  requireThat(releases && positionals.length === 1 && ['check','apply','rollback'].includes(command),
    'Use the published helper with check, apply or rollback and --dir ABSOLUTE_PATH.');
  const dir = await directory(values.dir);
  const from = await identify(dir);
  await checkPreview(dir);
  if (command === 'check' || (command === 'apply' && from === latest)) {
    return { status: from === latest ? 'current' : 'ready', version: from, latest };
  }
  requireThat(command !== 'rollback' || from === latest, 'Rollback requires the upgraded installation.');
  const server = await reserve(Number(values.port));
  try { return await change(dir, from, command === 'apply' ? latest : before, values); }
  finally { server.close(); }
}
try { console.log(JSON.stringify(await main())); }
catch (error) {
  // Do not expose user content, credentials, private filenames or subprocess output to agent logs.
  console.error(error instanceof Stop ? error.message : 'Upgrade stopped. Check permissions, available space, tar, locks and installed files. ' + (error.code || ''));
  process.exitCode = 1;
}
