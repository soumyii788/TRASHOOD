from rest_framework.pagination import PageNumberPagination


class StandardResultsSetPagination(PageNumberPagination):
    """
    Standard pagination for list endpoints.
    Allows clients to override page_size via query parameter up to max_page_size.
    """
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class CatalogPagination(PageNumberPagination):
    """
    Pagination class for scrap catalog with a larger default page size
    to support full catalog display on frontend while preserving pagination structure.
    """
    page_size = 100
    page_size_query_param = 'page_size'
    max_page_size = 200
