// Fest hinterlegte Videoausschnitte: YouTube-ID -> [Start, Ende] in Sekunden. Sofort da, ohne Suche und ohne Gemini.
// Neue Stellen kommen aus Einstellungen → Videoausschnitte → „Ausschnitte kopieren“.
export const CLIPS = {
  // Reine Vorführvideos unter 45 Sekunden: ganzes Video (Einzelbilder über i.ytimg.com geprüft, Dezember 2026)
  'iBDXkpKDRy8': [0, 6], 'hzALkeq748Y': [0, 10], 'PzX0v9JQJVA': [0, 13], 'BRfxI2Es2lE': [0, 14], 'QAMHnR4zw_0': [0, 15],
  'SbSNUXPRkc8': [0, 16], '54d4TFnM2Z8': [0, 17], 'NKekqeudgWs': [0, 17], 'ayQoxw8sRTk': [0, 23], 'f6EQ8QWMq-8': [0, 24],
  'eQaSpG7aMYQ': [0, 25], '8PNbAeLl68w': [0, 27], 'HlXdQjP0FJ0': [0, 28], 'c709Ym6HWHc': [0, 35], '3VGCNAqvdUQ': [0, 37],
  'U7HeutDqS_w': [0, 39], '0wrB8VduUnM': [0, 43], 'MtXdEcW3Eog': [0, 29], 'Nc-JGSZZMAQ': [0, 17],
  'G9uNaXGTJ4w': [0, 12], '_t3lrPI6Ns4': [0, 11], 'aTYlqC_JacQ': [0, 17], 'jPjhQ2hsAds': [0, 13], 'Nhvz9EzdJ4U': [0, 16], 'zkP0MsTcIVU': [0, 16], '3VLTzIrnb5g': [0, 16], 'XY8KzdDcMFg': [0, 21], 'QYYz9EvYYFg': [0, 13], 'kkkTfzi2gj4': [0, 31], 'EtSJ8rwm5M8': [0, 16], 'xVSwJhJCsgo': [0, 27], '-X3sDsQ4QhI': [0, 13], 'BDXhn8ta3Vo': [0, 25], 'NnVhqMQRvmM': [0, 21], 'Z5FA9aq3L6A': [0, 15], 'x2K8uH7dcqg': [0, 22],
  // Einseitige Übungen (Dezember 2026), Einzelbilder über i.ytimg.com geprüft
  '8gj61CiAsH8': [0, 22], 'tQNktxPkSeE': [0, 8], '_r_vsI64pyw': [0, 20], 'a9lx_T0f7yc': [0, 40], '-1YTYYeqUwQ': [0, 38], 'iF7aqecFJeE': [0, 38], 'VUl8R0kn6v4': [0, 20], '04AURr-lWJY': [0, 29], '_VEku5gTQeU': [0, 14], 'fc-yb-xn6dw': [0, 43], 'A2xZFjPUX5M': [0, 12], '9-E7YW2WAlM': [0, 26], 'aJvS2PODfwI': [0, 12], '1F6lrpwZTWU': [0, 23], 'JyJJLEnCcUo': [0, 44], '4vPCvsR7Myw': [0, 14], 'R6iTvagg4f4': [0, 36], 'ZM_17SJC528': [0, 30], '3RKKnZhhelE': [0, 19], 'BTMamJ3wZYU': [0, 34], 'gcGNypjIQDo': [0, 36], 'Yq75-6SUn7A': [0, 39], 'bIUl_AsST0c': [0, 34],
  // Von Gemini in Lees App gefunden (22.12.2026), an die Videolänge angepasst
  '6mf0oa2GGUc': [26, 39], '7v_V6xiA_AA': [180, 188], 'tg-jOYwhI5w': [132, 146], 'G-Vamqoy8qM': [365, 378], '5bJEigM5iVg': [360, 373],
  'Q2oZnfmwpUU': [105, 114], 'OYDmnI9NOzg': [22, 32], 'LBhaLLc153A': [174, 183], 'H8Swl1N-uis': [150, 160], '-4LVK1crLSw': [318, 328],
  'MyqQRJ2lW7Q': [3, 20], '9ZknEYboBOQ': [7, 21], 'xAUvXdHu1sI': [67, 77], '5Erf7-OQGAQ': [6, 15], 'htyDuCI8cm8': [20, 34],
  '6OZA6IRF1rw': [0, 8], 'VzIcGAgBiaM': [0, 22], 'zw43enZOyc8': [106, 118], 'iwkeoXrKXdk': [11, 27], '1E79pymJngo': [36, 53],
  'HnQGKxU3eds': [5, 13], 'owc-JZa0oVM': [47, 55], '5o9czDnYAHw': [30, 50], 'Yd1grZkAark': [269, 280], 'PRw7ieDBLl4': [52, 63],
  'd2uus7QUt4c': [353, 366], 'WKEl69bIGus': [3, 25], 'lDfNbXS2E0Y': [0, 8], 'p40iUjf02j0': [99, 107], 'mRy9m2Q9_1I': [33, 44],
  'c2Q17FVxYbE': [0, 8], 'fURsHPHgssI': [23, 36], 'wR1xbyd8VI8': [24, 32], 'sHeLHRd_nCs': [54, 66], '3MKmYlhxgOo': [29, 37],
  'zC3nLlEvin4': [76, 90], 'IBGvZUzoQiQ': [36, 58], 'JEpN7tk0T8c': [155, 166], '0XVbn86Btj0': [352, 370], 'JXztA3fLp50': [7, 16],
  'YgIf-8yklUA': [30, 43],
  // Zweite Lieferung vom 22.12.2026, vor allem Yoga und Surf
  'NFZ_KomXVB8': [36, 47], 'jFK8FOiLa_M': [70, 83], 'VBobkldqqvk': [43, 68], 'LSkyinhmA8k': [39, 48], 'UXUGfiNL1lI': [64, 74],
  'TxNvQqcEV48': [20, 34], 'XU0wJ0OTopU': [39, 54], 'kH12QrSGedM': [3, 28], '1Y0YjXS9sKI': [16, 32], 'kkGY3xBnaGc': [29, 52],
  'pJhevMZfOHA': [157, 166], 'S6gB0QHbWFE': [36, 50], '_u3NOB8pZf8': [13, 30], 'YBGtKQgExZo': [43, 53], 'oNNVpM8sJvc': [43, 59],
  'lqCqETr7Q0g': [12, 26], 'goN4rWbQUn4': [15, 40], 'xwGv90wpgKU': [18, 26], 'XUcAuYd7VU0': [30, 55], '8KsyQvwi85Q': [79, 94],
  '8q7GxnIFsQo': [69, 81], 'DsuQQMzFU-4': [43, 63], '1PJL_3WqWwk': [166, 183], 'u5vmOYplovM': [220, 237], 'QdGTI4Lshg4': [0, 31],
  'vQ7Sc7kFA7E': [242, 256], 'X4P7z_Kgmu8': [4, 12], 'Zfr6wizR8rs': [366, 378], 'IJDOoVyVjhc': [15, 25], 'Gkh7ZF_lcGw': [8, 23],
  'CQk4MHY2_Tc': [16, 24],
};
