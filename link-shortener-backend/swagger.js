'use strict';

const errorResponse = (description) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' }
    }
  }
});

const jsonBody = (schema) => ({
  required: true,
  content: { 'application/json': { schema } }
});

const okJson = (schema, description = 'Успешный ответ') => ({
  description,
  content: { 'application/json': { schema } }
});

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Click.me API',
    version: '2.0.0',
    description: 'Сервис сокращения ссылок с аналитикой, группами, поддержкой и администрированием.'
  },
  servers: [{ url: '/api', description: 'Основной API' }],
  tags: [
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Links' },
    { name: 'Groups' },
    { name: 'Analytics' },
    { name: 'Support' },
    { name: 'Notifications' },
    { name: 'Admin' },
    { name: 'Public' },
    { name: 'Redirect' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: { type: 'string' },
          code: { type: 'string' },
          details: { type: 'array', items: { type: 'object' } }
        }
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          email: { type: 'string', format: 'email' },
          name: { type: 'string' },
          role: { type: 'string', enum: ['user', 'admin'] },
          status: { type: 'string', enum: ['active', 'blocked'] },
          avatarUrl: { type: 'string', nullable: true },
          isVerified: { type: 'boolean' },
          lastLoginAt: { type: 'integer', nullable: true },
          settings: { type: 'object' },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      AuthResponse: {
        type: 'object',
        properties: {
          token: { type: 'string' },
          refreshToken: { type: 'string' },
          expiresIn: { type: 'string' },
          user: { $ref: '#/components/schemas/User' }
        }
      },
      Link: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          title: { type: 'string', nullable: true },
          originalUrl: { type: 'string' },
          shortCode: { type: 'string' },
          shortUrl: { type: 'string' },
          alias: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['active', 'inactive', 'expired', 'exhausted', 'deleted'] },
          isActive: { type: 'boolean' },
          isFavorite: { type: 'boolean' },
          hasPassword: { type: 'boolean' },
          clicks: { type: 'integer' },
          maxClicks: { type: 'integer', nullable: true },
          expiresAt: { type: 'integer', nullable: true },
          tags: { type: 'array', items: { type: 'string' } },
          lastAccessedAt: { type: 'integer', nullable: true },
          groupId: { type: 'integer', nullable: true },
          group: { type: 'object', nullable: true },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      LinkInput: {
        type: 'object',
        required: ['originalUrl'],
        properties: {
          originalUrl: { type: 'string' },
          title: { type: 'string', nullable: true },
          alias: { type: 'string', nullable: true },
          groupId: { type: 'integer', nullable: true },
          expiresAt: { type: 'string', nullable: true },
          password: { type: 'string', nullable: true },
          maxClicks: { type: 'integer', nullable: true },
          tags: { type: 'array', items: { type: 'string' } },
          utmParams: { type: 'object', nullable: true },
          isActive: { type: 'boolean' },
          isFavorite: { type: 'boolean' }
        }
      },
      Group: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          description: { type: 'string' },
          color: { type: 'string', nullable: true },
          linksCount: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      Click: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          ip: { type: 'string', nullable: true },
          referer: { type: 'string', nullable: true },
          location: {
            type: 'object',
            properties: {
              country: { type: 'string', nullable: true },
              countryName: { type: 'string', nullable: true },
              city: { type: 'string', nullable: true }
            }
          },
          device: { type: 'string', nullable: true },
          browser: { type: 'string', nullable: true },
          os: { type: 'string', nullable: true },
          timestamp: { type: 'integer' }
        }
      },
      SupportMessage: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          ticketId: { type: 'integer' },
          body: { type: 'string' },
          senderRole: { type: 'string', enum: ['user', 'admin', 'system'] },
          sender: { type: 'object', nullable: true },
          readAt: { type: 'integer', nullable: true },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      SupportTicket: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          subject: { type: 'string' },
          status: { type: 'string', enum: ['open', 'pending', 'resolved', 'closed'] },
          priority: { type: 'string', enum: ['low', 'normal', 'high'] },
          lastMessageAt: { type: 'integer', nullable: true },
          unreadCount: { type: 'integer' },
          user: { type: 'object', nullable: true },
          assignedAdmin: { type: 'object', nullable: true },
          lastMessage: { $ref: '#/components/schemas/SupportMessage' },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      Notification: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          type: { type: 'string' },
          title: { type: 'string' },
          body: { type: 'string', nullable: true },
          link: { type: 'string', nullable: true },
          isRead: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' }
        }
      },
      Pagination: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
          totalPages: { type: 'integer' }
        }
      }
    }
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Регистрация',
        security: [],
        requestBody: jsonBody({
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            name: { type: 'string' }
          }
        }),
        responses: {
          201: okJson({ $ref: '#/components/schemas/AuthResponse' }),
          409: errorResponse('Email занят')
        }
      }
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Вход',
        security: [],
        requestBody: jsonBody({
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string' }
          }
        }),
        responses: {
          200: okJson({ $ref: '#/components/schemas/AuthResponse' }),
          401: errorResponse('Неверные данные')
        }
      }
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Обновление пары токенов',
        security: [],
        requestBody: jsonBody({
          type: 'object',
          required: ['refreshToken'],
          properties: { refreshToken: { type: 'string' } }
        }),
        responses: {
          200: okJson({ $ref: '#/components/schemas/AuthResponse' }),
          401: errorResponse('Refresh-токен отозван')
        }
      }
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Выход',
        security: [],
        requestBody: jsonBody({
          type: 'object',
          properties: { refreshToken: { type: 'string' } }
        }),
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Запрос восстановления пароля',
        security: [],
        requestBody: jsonBody({
          type: 'object',
          required: ['email'],
          properties: { email: { type: 'string', format: 'email' } }
        }),
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Сброс пароля по токену',
        security: [],
        requestBody: jsonBody({
          type: 'object',
          required: ['token', 'newPassword'],
          properties: {
            token: { type: 'string' },
            newPassword: { type: 'string', minLength: 8 }
          }
        }),
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Профиль текущего пользователя',
        responses: { 200: okJson({ $ref: '#/components/schemas/User' }) }
      },
      put: {
        tags: ['Users'],
        summary: 'Изменение профиля',
        requestBody: jsonBody({
          type: 'object',
          properties: {
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            avatarUrl: { type: 'string', nullable: true }
          }
        }),
        responses: { 200: okJson({ $ref: '#/components/schemas/User' }) }
      },
      delete: {
        tags: ['Users'],
        summary: 'Удаление аккаунта',
        requestBody: jsonBody({
          type: 'object',
          required: ['password'],
          properties: { password: { type: 'string' } }
        }),
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/users/me/password': {
      put: {
        tags: ['Users'],
        summary: 'Смена пароля',
        requestBody: jsonBody({
          type: 'object',
          required: ['currentPassword', 'newPassword'],
          properties: {
            currentPassword: { type: 'string' },
            newPassword: { type: 'string', minLength: 8 }
          }
        }),
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/users/me/settings': {
      get: {
        tags: ['Users'],
        summary: 'Настройки',
        responses: { 200: okJson({ type: 'object' }) }
      },
      put: {
        tags: ['Users'],
        summary: 'Обновление настроек',
        requestBody: jsonBody({
          type: 'object',
          properties: {
            language: { type: 'string', enum: ['ru', 'en'] },
            timezone: { type: 'string' },
            notifications: { type: 'boolean' }
          }
        }),
        responses: { 200: okJson({ $ref: '#/components/schemas/User' }) }
      }
    },
    '/users/me/stats': {
      get: {
        tags: ['Users'],
        summary: 'Статистика аккаунта',
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/links': {
      get: {
        tags: ['Links'],
        summary: 'Список ссылок',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'groupId', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string' } }
        ],
        responses: {
          200: okJson({
            allOf: [
              { $ref: '#/components/schemas/Pagination' },
              { type: 'object', properties: { items: { type: 'array', items: { $ref: '#/components/schemas/Link' } } } }
            ]
          })
        }
      },
      post: {
        tags: ['Links'],
        summary: 'Создание ссылки',
        requestBody: jsonBody({ $ref: '#/components/schemas/LinkInput' }),
        responses: { 201: okJson({ $ref: '#/components/schemas/Link' }) }
      }
    },
    '/links/{id}': {
      get: {
        tags: ['Links'],
        summary: 'Ссылка по id',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/Link' }) }
      },
      put: {
        tags: ['Links'],
        summary: 'Обновление ссылки',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: jsonBody({ $ref: '#/components/schemas/LinkInput' }),
        responses: { 200: okJson({ $ref: '#/components/schemas/Link' }) }
      },
      delete: {
        tags: ['Links'],
        summary: 'Перемещение в корзину',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/links/{id}/activate': {
      post: {
        tags: ['Links'],
        summary: 'Включить ссылку',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/Link' }) }
      }
    },
    '/links/{id}/deactivate': {
      post: {
        tags: ['Links'],
        summary: 'Выключить ссылку',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/Link' }) }
      }
    },
    '/links/{id}/favorite': {
      post: {
        tags: ['Links'],
        summary: 'Добавить или убрать из избранного',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/Link' }) }
      }
    },
    '/links/{id}/restore': {
      post: {
        tags: ['Links'],
        summary: 'Восстановить из корзины',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/Link' }) }
      }
    },
    '/links/{id}/qr': {
      get: {
        tags: ['Links'],
        summary: 'QR-код ссылки',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/links/{id}/preview': {
      get: {
        tags: ['Links'],
        summary: 'Предпросмотр целевой страницы',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/links/trash': {
      get: {
        tags: ['Links'],
        summary: 'Корзина',
        responses: { 200: okJson({ type: 'array', items: { $ref: '#/components/schemas/Link' } }) }
      },
      delete: {
        tags: ['Links'],
        summary: 'Очистить корзину',
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/links/check-alias': {
      get: {
        tags: ['Links'],
        summary: 'Проверка доступности алиаса',
        parameters: [{ name: 'alias', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/groups': {
      get: {
        tags: ['Groups'],
        summary: 'Список групп',
        responses: { 200: okJson({ type: 'array', items: { $ref: '#/components/schemas/Group' } }) }
      },
      post: {
        tags: ['Groups'],
        summary: 'Создание группы',
        requestBody: jsonBody({
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string' },
            description: { type: 'string' },
            color: { type: 'string' }
          }
        }),
        responses: { 201: okJson({ $ref: '#/components/schemas/Group' }) }
      }
    },
    '/groups/{id}': {
      get: {
        tags: ['Groups'],
        summary: 'Группа с ссылками',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/Group' }) }
      },
      put: {
        tags: ['Groups'],
        summary: 'Обновление группы',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: jsonBody({
          type: 'object',
          properties: {
            name: { type: 'string' },
            description: { type: 'string' },
            color: { type: 'string' }
          }
        }),
        responses: { 200: okJson({ $ref: '#/components/schemas/Group' }) }
      },
      delete: {
        tags: ['Groups'],
        summary: 'Удаление группы',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/analytics/overview': {
      get: {
        tags: ['Analytics'],
        summary: 'Общая аналитика',
        parameters: [
          { name: 'period', in: 'query', schema: { type: 'string', enum: ['today', '7d', '30d', '90d', 'all'] } },
          { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } }
        ],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/analytics/links/{id}': {
      get: {
        tags: ['Analytics'],
        summary: 'Аналитика ссылки',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'period', in: 'query', schema: { type: 'string' } }
        ],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/analytics/links/{id}/clicks': {
      get: {
        tags: ['Analytics'],
        summary: 'Переходы ссылки',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } }
        ],
        responses: {
          200: okJson({
            allOf: [
              { $ref: '#/components/schemas/Pagination' },
              { type: 'object', properties: { items: { type: 'array', items: { $ref: '#/components/schemas/Click' } } } }
            ]
          })
        }
      }
    },
    '/analytics/links/{id}/export': {
      get: {
        tags: ['Analytics'],
        summary: 'Экспорт переходов в CSV',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'CSV-файл' } }
      }
    },
    '/analytics/export/links': {
      get: {
        tags: ['Analytics'],
        summary: 'Экспорт ссылок в CSV',
        responses: { 200: { description: 'CSV-файл' } }
      }
    },
    '/support/tickets': {
      get: {
        tags: ['Support'],
        summary: 'Обращения пользователя',
        responses: {
          200: okJson({
            allOf: [
              { $ref: '#/components/schemas/Pagination' },
              { type: 'object', properties: { items: { type: 'array', items: { $ref: '#/components/schemas/SupportTicket' } } } }
            ]
          })
        }
      },
      post: {
        tags: ['Support'],
        summary: 'Создание обращения',
        requestBody: jsonBody({
          type: 'object',
          required: ['subject', 'message'],
          properties: {
            subject: { type: 'string' },
            message: { type: 'string' },
            priority: { type: 'string', enum: ['low', 'normal', 'high'] }
          }
        }),
        responses: { 201: okJson({ $ref: '#/components/schemas/SupportTicket' }) }
      }
    },
    '/support/tickets/{id}': {
      get: {
        tags: ['Support'],
        summary: 'Обращение с перепиской',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/SupportTicket' }) }
      },
      put: {
        tags: ['Support'],
        summary: 'Изменение обращения',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: jsonBody({ type: 'object' }),
        responses: { 200: okJson({ $ref: '#/components/schemas/SupportTicket' }) }
      },
      delete: {
        tags: ['Support'],
        summary: 'Удаление обращения',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/support/tickets/{id}/messages': {
      get: {
        tags: ['Support'],
        summary: 'Сообщения обращения',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          200: okJson({
            allOf: [
              { $ref: '#/components/schemas/Pagination' },
              { type: 'object', properties: { items: { type: 'array', items: { $ref: '#/components/schemas/SupportMessage' } } } }
            ]
          })
        }
      },
      post: {
        tags: ['Support'],
        summary: 'Отправка сообщения',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: jsonBody({
          type: 'object',
          required: ['message'],
          properties: { message: { type: 'string' } }
        }),
        responses: { 201: okJson({ $ref: '#/components/schemas/SupportMessage' }) }
      }
    },
    '/support/tickets/{id}/read': {
      post: {
        tags: ['Support'],
        summary: 'Отметить прочитанным',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/support/tickets/unread': {
      get: {
        tags: ['Support'],
        summary: 'Счётчик непрочитанных',
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Уведомления',
        responses: {
          200: okJson({
            allOf: [
              { $ref: '#/components/schemas/Pagination' },
              { type: 'object', properties: { items: { type: 'array', items: { $ref: '#/components/schemas/Notification' } } } }
            ]
          })
        }
      }
    },
    '/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        summary: 'Непрочитанные уведомления',
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/notifications/read-all': {
      post: {
        tags: ['Notifications'],
        summary: 'Прочитать все',
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/notifications/{id}/read': {
      post: {
        tags: ['Notifications'],
        summary: 'Прочитать уведомление',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/Notification' }) }
      }
    },
    '/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Статистика сервиса',
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/admin/users': {
      get: {
        tags: ['Admin'],
        summary: 'Пользователи',
        responses: {
          200: okJson({
            allOf: [
              { $ref: '#/components/schemas/Pagination' },
              { type: 'object', properties: { items: { type: 'array', items: { $ref: '#/components/schemas/User' } } } }
            ]
          })
        }
      },
      post: {
        tags: ['Admin'],
        summary: 'Создание пользователя',
        requestBody: jsonBody({
          type: 'object',
          required: ['email', 'password', 'name'],
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string' },
            name: { type: 'string' },
            role: { type: 'string', enum: ['user', 'admin'] },
            status: { type: 'string', enum: ['active', 'blocked'] }
          }
        }),
        responses: { 201: okJson({ $ref: '#/components/schemas/User' }) }
      }
    },
    '/admin/users/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Пользователь',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/User' }) }
      },
      put: {
        tags: ['Admin'],
        summary: 'Изменение пользователя',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: jsonBody({ type: 'object' }),
        responses: { 200: okJson({ $ref: '#/components/schemas/User' }) }
      },
      delete: {
        tags: ['Admin'],
        summary: 'Удаление пользователя',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/admin/users/{id}/block': {
      post: {
        tags: ['Admin'],
        summary: 'Блокировка пользователя',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/User' }) }
      }
    },
    '/admin/users/{id}/unblock': {
      post: {
        tags: ['Admin'],
        summary: 'Разблокировка пользователя',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/User' }) }
      }
    },
    '/admin/tickets': {
      get: {
        tags: ['Admin'],
        summary: 'Все обращения',
        responses: {
          200: okJson({
            allOf: [
              { $ref: '#/components/schemas/Pagination' },
              { type: 'object', properties: { items: { type: 'array', items: { $ref: '#/components/schemas/SupportTicket' } } } }
            ]
          })
        }
      }
    },
    '/admin/tickets/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Обращение',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/SupportTicket' }) }
      },
      put: {
        tags: ['Admin'],
        summary: 'Изменение обращения',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: jsonBody({ type: 'object' }),
        responses: { 200: okJson({ $ref: '#/components/schemas/SupportTicket' }) }
      }
    },
    '/admin/tickets/{id}/messages': {
      post: {
        tags: ['Admin'],
        summary: 'Ответ администратора',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: jsonBody({
          type: 'object',
          required: ['message'],
          properties: { message: { type: 'string' } }
        }),
        responses: { 201: okJson({ $ref: '#/components/schemas/SupportMessage' }) }
      }
    },
    '/public/links': {
      post: {
        tags: ['Public'],
        summary: 'Создание ссылки без регистрации',
        security: [],
        requestBody: jsonBody({ $ref: '#/components/schemas/LinkInput' }),
        responses: {
          201: okJson({
            type: 'object',
            properties: {
              link: { $ref: '#/components/schemas/Link' },
              manageToken: { type: 'string' }
            }
          })
        }
      }
    },
    '/public/links/{token}': {
      get: {
        tags: ['Public'],
        summary: 'Гостевая ссылка по токену управления',
        security: [],
        parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: okJson({ $ref: '#/components/schemas/Link' }) }
      },
      delete: {
        tags: ['Public'],
        summary: 'Удаление гостевой ссылки',
        security: [],
        parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/public/links/{token}/qr': {
      get: {
        tags: ['Public'],
        summary: 'QR-код гостевой ссылки',
        security: [],
        parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/public/stats': {
      get: {
        tags: ['Public'],
        summary: 'Публичная статистика сервиса',
        security: [],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/public/resolve/{shortCode}': {
      get: {
        tags: ['Public'],
        summary: 'Информация о коротком коде',
        security: [],
        parameters: [{ name: 'shortCode', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/public/check-alias': {
      get: {
        tags: ['Public'],
        summary: 'Проверка алиаса',
        security: [],
        parameters: [{ name: 'alias', in: 'query', required: true, schema: { type: 'string' } }],
        responses: { 200: okJson({ type: 'object' }) }
      }
    },
    '/{shortCode}': {
      get: {
        tags: ['Redirect'],
        summary: 'Переход по короткой ссылке',
        security: [],
        parameters: [{ name: 'shortCode', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          302: { description: 'Редирект на целевой адрес' },
          200: { description: 'HTML-форма ввода пароля' },
          404: { description: 'HTML-страница: ссылка не найдена' },
          410: { description: 'HTML-страница: ссылка недоступна' }
        }
      }
    },
    '/{shortCode}/verify': {
      post: {
        tags: ['Redirect'],
        summary: 'Проверка пароля ссылки',
        security: [],
        parameters: [{ name: 'shortCode', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/x-www-form-urlencoded': {
              schema: { type: 'object', required: ['password'], properties: { password: { type: 'string' } } }
            }
          }
        },
        responses: {
          302: { description: 'Редирект на целевой адрес' },
          401: { description: 'Неверный пароль' }
        }
      }
    },
    '/{shortCode}/qr': {
      get: {
        tags: ['Redirect'],
        summary: 'PNG QR-код короткой ссылки',
        security: [],
        parameters: [{ name: 'shortCode', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'PNG-изображение' }, 404: errorResponse('Ссылка не найдена') }
      }
    }
  }
};
