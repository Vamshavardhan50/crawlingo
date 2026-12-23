from typing import Optional
from ._crawlingo_core import Page as _CorePage
from .element import ElementCollection
from .exceptions import handle_core_exception

class Page:
    """
    Core page extraction class. Implements lazy-loading fetching and hook lifecycles.
    """
    @classmethod
    def create(
        cls,
        url: str,
        auto_match: bool = False,
        timeout: Optional[int] = None,
        retries: Optional[int] = None,
        headers: dict = None,
        cookies: dict = None,
        proxy: str = None,
        session: Optional["Session"] = None,
    ) -> "Page":
        page = cls(
            url=url,
            auto_match=auto_match,
            timeout=timeout,
            retries=retries,
            headers=headers,
            cookies=cookies,
            proxy=proxy,
            session=session,
        )
        page._ensure_loaded()
        return page

    def __init__(
        self,
        url: str,
        auto_match: bool = False,
        timeout: Optional[int] = None,
        retries: Optional[int] = None,
        headers: dict = None,
        cookies: dict = None,
        proxy: str = None,
        session: Optional["Session"] = None,
    ):
        self._url = url
        self._auto_match = auto_match
        self._timeout = timeout
        self._retries = retries
        self._headers = headers or {}
        self._cookies = cookies or {}
        self._proxy = proxy
        self._session = session
        
        self._core_page = None
        self._before_fetch_hooks = []
        self._after_fetch_hooks = []
        self._before_parse_hooks = []
        self._after_extract_hooks = []

    def _ensure_loaded(self):
        if self._core_page is not None:
            return

        core_session = self._session._core_session if self._session is not None else None

        # 1. Trigger before_fetch hooks
        class RequestContext:
            def __init__(self, url, headers):
                self.url = url
                self.headers = headers
        
        req_ctx = RequestContext(self._url, self._headers)
        for hook in self._before_fetch_hooks:
            hook(req_ctx)

        class ResponseContext:
            def __init__(self, status):
                self.status = status

        def prepare_html(status, html):
            response = ResponseContext(status)
            for hook in self._after_fetch_hooks:
                hook(response)
            changed = False
            for hook in self._before_parse_hooks:
                result = hook(html)
                if result is not None:
                    if not isinstance(result, str):
                        raise TypeError("before_parse must return str or None")
                    html = result
                    changed = True
            return html if changed else None

        try:
            self._core_page = _CorePage(
                req_ctx.url,
                session=core_session,
                auto_match=self._auto_match,
                timeout=self._timeout,
                retries=self._retries,
                headers=req_ctx.headers or None,
                cookies=self._cookies or None,
                proxy=self._proxy,
                before_parse=prepare_html if self._before_parse_hooks or self._after_fetch_hooks else None,
            )
            self._url = req_ctx.url
        except Exception as e:
            raise handle_core_exception(e)

    @property
    def url(self) -> str:
        return self._url

    @property
    def status(self) -> int:
        self._ensure_loaded()
        return self._core_page.status

    def html(self) -> str:
        self._ensure_loaded()
        return self._core_page.html()

    def title(self) -> str:
        self._ensure_loaded()
        return self._core_page.title()

    def css(self, selector: str) -> ElementCollection:
        self._ensure_loaded()
        return ElementCollection(self._core_page.css(selector), self._after_extract_hooks)

    def xpath(self, query: str) -> ElementCollection:
        self._ensure_loaded()
        return ElementCollection(self._core_page.xpath(query), self._after_extract_hooks)

    def find_text(self, text: str) -> ElementCollection:
        self._ensure_loaded()
        return ElementCollection(self._core_page.find_text(text), self._after_extract_hooks)

    def after_text(self, text: str) -> ElementCollection:
        self._ensure_loaded()
        return ElementCollection(self._core_page.after_text(text), self._after_extract_hooks)

    def before_text(self, text: str) -> ElementCollection:
        self._ensure_loaded()
        return ElementCollection(self._core_page.before_text(text), self._after_extract_hooks)

    def regex(self, pattern: str) -> ElementCollection:
        self._ensure_loaded()
        try:
            return ElementCollection(self._core_page.regex(pattern), self._after_extract_hooks)
        except Exception as e:
            raise handle_core_exception(e)

    # Hooks configuration
    def before_fetch(self, fn) -> "Page":
        self._before_fetch_hooks.append(fn)
        return self

    def after_fetch(self, fn) -> "Page":
        self._after_fetch_hooks.append(fn)
        return self

    def before_parse(self, fn) -> "Page":
        """Transform fetched HTML before parsing. Return a string or None to keep it."""
        self._before_parse_hooks.append(fn)
        return self

    def after_extract(self, fn) -> "Page":
        self._after_extract_hooks.append(fn)
        return self
