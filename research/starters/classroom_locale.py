"""Shared language support for the five local experiments. No extra packages needed."""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

LANGUAGES = ("en", "zh-CN", "zh")


def language(tag: str) -> str:
    if tag not in LANGUAGES:
        raise ValueError("Use --lang en or --lang zh-CN.")
    return "en" if tag == "en" else "zh-CN"


def translator(tag: str):
    english = language(tag) == "en"
    return lambda en, zh: en if english else zh


class StarterParser(argparse.ArgumentParser):
    """Select the language before argparse processes --help or validates values."""

    def __init__(self, en: str, zh: str):
        probe = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
        probe.add_argument("--lang", default="en", choices=LANGUAGES)
        self.lang = language(probe.parse_known_args()[0].lang)
        self.tr = translator(self.lang)
        super().__init__(description=self.tr(en, zh), add_help=False, allow_abbrev=False)
        self._optionals.title = self.tr("Options", "选项")
        self.add_argument("-h", "--help", action="help", help=self.tr("Show this help and exit", "显示帮助并退出"))
        self.add_argument("--lang", default=self.lang, type=language, metavar="{en,zh-CN,zh}",
                          help=self.tr("Output language (default en)", "输出语言（默认 en，zh 即 zh-CN）"))

    def format_usage(self):
        return super().format_usage().replace("usage: ", self.tr("Usage: ", "用法："), 1)

    def format_help(self):
        return super().format_help().replace("usage: ", self.tr("Usage: ", "用法："), 1)

    def error(self, message):
        if self.lang == "en":
            super().error(message)
        # Keep flag names and values intact. Do not change gettext for the whole process.
        for pattern, translated in (
            (r"argument (\S+): invalid int value: (.+)", r"\1 需要整数，收到 \2"),
            (r"argument (\S+): invalid float value: (.+)", r"\1 需要数字，收到 \2"),
            (r"argument (\S+): expected one argument", r"\1 需要一个参数"),
            (r"the following arguments are required: (.+)", r"缺少必填参数 \1"),
            (r"unrecognized arguments: (.+)", r"无法识别的参数 \1"),
        ):
            if re.fullmatch(pattern, message):
                message = re.sub(pattern, translated, message)
                break
        self.print_usage(sys.stderr)
        self.exit(2, f"{self.prog} 错误：{message}\n")


def configure_plot(matplotlib, lang: str) -> str:
    """Use the classroom subset without registering a system-wide font."""
    from matplotlib import font_manager

    fonts = ["DejaVu Sans"]
    plot_lang = language(lang)
    if plot_lang == "zh-CN":
        subset = Path(__file__).parent / "fonts" / "Plot-CJK.otf"
        if subset.is_file():
            font_manager.fontManager.addfont(str(subset))
        available = {font.name for font in font_manager.fontManager.ttflist}
        for name in ("Plot CJK", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC",
                     "Hiragino Sans GB", "SimHei", "WenQuanYi Zen Hei", "Arial Unicode MS"):
            if name in available:
                fonts.append(name)
                break
        else:
            plot_lang = "en"
            print("未找到可用的中文字体，图中标签改用英文。报告和摘要仍为中文。", file=sys.stderr)
    # Include the Chinese glyphs for readers who do not have this font installed.
    matplotlib.rcParams.update({"font.family": fonts, "svg.fonttype": "path" if plot_lang == "zh-CN" else "none",
                                "svg.hashsalt": "riemann-classroom"})
    return plot_lang
